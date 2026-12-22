// Estágio 2 = Atenção, 3 ou mais = Alerta ou superior. COR é uma escala distinta.
globalThis.mvNivel=function(rank,avisos,leituras){
 const classes=avisos.map(v=>String(v).trim().toLowerCase());
 const pico=Math.max(-1,...leituras.filter(Number.isFinite));
 if(rank>=3||classes.some(v=>v==='perigo'||v==='grande perigo')||pico>=10||rank===2&&pico>=0.5)return 'vermelho';
 if(rank===2||classes.includes('perigo potencial'))return 'amarelo';
 return '';
};
