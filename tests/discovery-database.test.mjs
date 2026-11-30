import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {createDiscoveryService} from '../server/discovery-service.mjs';
import {profileDefaults} from '../server/profile.mjs';

// Isolated development schema: exercises real locks and persistence without
// spending the app's global allowance or contacting a provider.
test('PostgreSQL persists discovery, isolates accounts and enforces concurrent lifetime reservations',
  {skip:process.env.RUN_DB_TESTS!=='1'},async()=>{
    const admin=new pg.Pool({connectionString:process.env.DATABASE_URL});
    const schema=`discovery_test_${crypto.randomUUID().replaceAll('-','')}`;
    let pool;
    try {
      await admin.query(`CREATE SCHEMA ${schema}`);
      pool=new pg.Pool({connectionString:process.env.DATABASE_URL,options:`-c search_path=${schema}`,max:5});
      await pool.query(await readFile(new URL('../server/schema.sql',import.meta.url),'utf8'));
      await pool.query("INSERT INTO upsight_accounts(user_id) VALUES('a'),('b')");
      const profile={...profileDefaults,maxBudget:100};
      await pool.query('UPDATE upsight_accounts SET profile=$1::jsonb',[JSON.stringify(profile)]);
      const accounts=(await pool.query('SELECT * FROM upsight_accounts ORDER BY user_id')).rows;
      let now=Date.parse('2026-11-30T12:00:00Z'),calls=0;
      const options={pool,apiKey:()=>'private-test-key',clock:()=>now,fetcher:async()=>{
        calls++;
        return {ok:true,json:async()=>({shopping:[
          {title:'Cotton shirt',source:'Private test fixture',price:'CAD 20',link:'https://example.com/shirt'},
          {title:'Linen shirt',source:'Private test fixture',price:'$30',link:'https://example.com/linen'},
        ]})};
      }};
      const service=createDiscoveryService(options);
      const first=await service.search(accounts[0]);
      assert.equal(first.items.length,1);assert.equal(first.previews.length,1);
      const id=first.items[0].id;
      assert.equal(await service.knownProduct('a',id),true);
      assert.equal(await service.knownProduct('b',id),false);
      assert.equal((await service.read(accounts[1])).catalog.length,0);
      assert.equal((await createDiscoveryService(options).search(accounts[0])).cached,true);
      assert.equal(calls,1,'Cache survives service restart');
      await pool.query("UPDATE upsight_accounts SET saved=$1::jsonb WHERE user_id='a'",[JSON.stringify([id])]);
      now+=31*60*1000;
      const current=(await pool.query("SELECT * FROM upsight_accounts WHERE user_id='a'")).rows[0];
      assert.equal((await service.read(current)).stale,true);
      assert.ok((await service.read(current)).catalog.some(x=>x.id===id));
      // Two separate service instances compete for the final allowed request.
      await pool.query('UPDATE upsight_discovery_budget SET requests=49');
      const concurrent=await Promise.allSettled([
        createDiscoveryService(options).search(current),
        createDiscoveryService(options).search(accounts[1]),
      ]);
      assert.equal(concurrent.filter(x=>x.status==='fulfilled').length,1);
      assert.equal(concurrent.filter(x=>x.status==='rejected').length,1);
      assert.match(concurrent.find(x=>x.status==='rejected').reason.message,/allowance/);
      assert.equal((await pool.query('SELECT requests FROM upsight_discovery_budget')).rows[0].requests,50);
      assert.equal(calls,2);
      await pool.query("DELETE FROM upsight_accounts WHERE user_id='a'");
      assert.equal((await pool.query("SELECT * FROM upsight_discovery WHERE user_id='a'")).rowCount,0);
      assert.equal((await pool.query('SELECT requests FROM upsight_discovery_budget')).rows[0].requests,50);
    } finally {
      if(pool)await pool.end();
      await admin.query(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    }
  });
