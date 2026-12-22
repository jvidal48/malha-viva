// Estágio 2 = Atenção, 3 ou mais = Alerta ou superior. COR é uma escala distinta.
globalThis.mvNivel=function(rank,avisos,leituras){
 const classes=avisos.map(v=>String(v).trim().toLowerCase());
 const pico=Math.max(-1,...leituras.filter(Number.isFinite));
 if(rank>=3||classes.some(v=>v==='perigo'||v==='grande perigo')||pico>=10||rank===2&&pico>=0.5)return 'vermelho';
 if(rank===2||classes.includes('perigo potencial'))return 'amarelo';
 return '';
};

// Não confundir a validade de um aviso com a hora de publicação.
globalThis.mvHojeFuturo=(inicio,agora)=>inicio>agora&&
 Math.floor((inicio-10800000)/86400000)===Math.floor((agora-10800000)/86400000);
globalThis.mvMaisGrave=(...cores)=>cores.includes('vermelho')?'vermelho':cores.includes('amarelo')?'amarelo':'';
globalThis.mvRecente=(t,agora)=>Number.isFinite(t)&&agora>=t&&agora-t<21600000;
globalThis.mvCorInmet=(avisos,agora)=>mvNivel(-1,avisos.map(a=>{
 const t=a.start??a.t0;
 if(t>agora)return mvHojeFuturo(t,agora)&&/perigo/i.test(a.sev)?'Perigo Potencial':'';
 return a.sev;
}),[]);
