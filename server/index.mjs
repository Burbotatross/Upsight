import express from 'express';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalog} from './catalog.mjs';
import {rank,normalizeProfile} from './ranking.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const app=express();app.disable('x-powered-by');app.use(express.json({limit:'32kb'}));
app.get('/api/health',(_,res)=>res.json({status:'ok',mode:'synthetic-demo'}));
app.get('/api/catalog',(_,res)=>res.json(catalog));
app.post('/api/recommendations',(req,res)=>{try{const profile=normalizeProfile(req.body?.profile);const input=req.body?.feedback;const feedback=Object.fromEntries(catalog.filter(x=>['like','hide','own'].includes(input?.[x.id])).map(x=>[x.id,input[x.id]]));res.json({items:rank(catalog,profile,feedback),limit:profile.plan==='Premium'?25:5,mode:'instant-demo'});}catch{res.status(400).json({error:'Invalid preference input'});}});
app.use('/api',(_,res)=>res.status(404).json({error:'Unknown API endpoint'}));
if(process.argv.includes('--production')){app.use(express.static(path.join(root,'dist')));app.get('*',(_,res)=>res.sendFile(path.join(root,'dist/index.html')));}else{const {createServer}=await import('vite');const vite=await createServer({root,server:{middlewareMode:true,allowedHosts:true},appType:'spa'});app.use(vite.middlewares);}
const port=Number(process.env.PORT)||5000;
app.listen(port,'0.0.0.0',()=>console.log(`Upsight demo ready on port ${port}`));
