/** Endereços da tela de IA (components/ConsentimentoIA.tsx): /oauth/consent (o Supabase manda para cá ao conectar uma IA) e /ia (ver e desconectar as IAs). */
export const CAMINHOS_DA_IA = ['/oauth/consent', '/ia']
export const naTelaDaIA = () => CAMINHOS_DA_IA.includes(location.pathname.replace(/\/$/, ''))
/** O endereço do servidor MCP (supabase/functions/mcp, servido pela Vercel em /mcp). */
export const ENDERECO_DO_MCP = 'https://www.opuscash.com.br/mcp'
