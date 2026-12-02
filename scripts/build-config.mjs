// Gera public/config.js a partir das variáveis de ambiente (Vercel > Settings > Environment Variables).
// A chave publicável do Supabase é pública por natureza; a segurança vem das regras (RLS) e das funções do banco.
import { writeFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL || 'https://wandbntqhewnuotujfet.supabase.co';
const key = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_y30c0Xzl_uSD5pcU9JnifA_0dM11vbe';

writeFileSync(new URL('../public/config.js', import.meta.url),
  `window.POKEHUB_CONFIG = ${JSON.stringify({ supabaseUrl: url, supabaseKey: key })};\n`);
console.log('config.js gerado para', url);
