import express from 'express';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {catalog,withDemoPostingTimes} from './catalog.mjs';
import {clerkMiddleware,getAuth,clerkClient} from '@clerk/express';
import {publishableKeyFromHost} from '@clerk/shared/keys';
import {ZodError} from 'zod';
import {CLERK_PROXY_PATH,clerkProxyMiddleware,getClerkProxyHost} from './middlewares/clerkProxyMiddleware.mjs';
import {pool,ensureAccount,findAccount} from './db.mjs';
import {createAccountRouter} from './account-routes.mjs';
if(process.argv.includes('--production'))process.env.NODE_ENV='production';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const app=express();
const httpServer=createServer(app);
app.disable('x-powered-by');
app.use(CLERK_PROXY_PATH,clerkProxyMiddleware());
app.use(express.json({limit:'32kb'}));
app.use(clerkMiddleware((req)=>({
  publishableKey:publishableKeyFromHost(getClerkProxyHost(req)??'',process.env.CLERK_PUBLISHABLE_KEY),
})));
app.get('/api/health',(_,res)=>res.json({status:'ok',mode:'live-demonstrator',demoCatalog:'synthetic'}));
app.get('/api/catalog',(_,res)=>res.json(withDemoPostingTimes(catalog)));
app.use('/api',createAccountRouter({getAuth,clerkClient,pool,ensureAccount,findAccount}));
app.use('/api',(_,res)=>res.status(404).json({error:'Unknown API endpoint'}));
app.use((error,_req,res,_next)=>{
  if(error instanceof ZodError)return res.status(400).json({error:error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; ')});
  if(error.type==='entity.parse.failed')return res.status(400).json({error:'Invalid JSON request.'});
  if(error.type==='entity.too.large')return res.status(413).json({error:'Request is too large.'});
  const status=error.status>=400&&error.status<500?error.status:error.status===503?503:500;
  if(status===500)console.error('API request failed',error.code||error.name);
  res.status(status).json({error:status===500?'Unable to save or load your account. Please retry.':error.message});
});
if(process.argv.includes('--production')){app.use(express.static(path.join(root,'dist')));app.get('*',(_,res)=>res.sendFile(path.join(root,'dist/index.html')));}else{const {createServer}=await import('vite');const vite=await createServer({root,server:{middlewareMode:true,allowedHosts:true,hmr:{server:httpServer}},appType:'spa'});app.use(vite.middlewares);}
const port=Number(process.env.PORT)||5000;
httpServer.listen(port,'0.0.0.0',()=>console.log(`Upsight demo ready on port ${port}`));
