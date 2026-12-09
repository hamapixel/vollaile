import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react(),{name:'platform-entry',configureServer(server){server.middlewares.use((req,res,next)=>{if(req.method==='GET'&&['/administration','/administration/'].includes(req.url?.split('?')[0]??'')){res.writeHead(302,{Location:'/superadmin'});res.end();return}next()})}}],
  server: { proxy: { '/api': { target: 'http://backend:8000', changeOrigin: false }, '/administration': {target:'http://backend:8000',changeOrigin:false}, '/admin-static': {target:'http://backend:8000',changeOrigin:false} } },
})
