/* Malha Viva · EXPERIMENTAL · Indicador de confiabilidade da chuva por ponto (bairro).
   Mede a COBERTURA dos pluviômetros num ponto. Não mede risco nem acerto de previsão.
   Regras centrais:
   - Leitura ausente (null, vazia, negativa ou sem horário) é descartada. Nunca vira 0 mm.
   - Leitura com mais de idadeMax minutos é descartada.
   - Sem cobertura suficiente, a estimativa é null ("inconclusivo"), nunca "sem chuva".
   - Este indicador nunca suaviza nem substitui alerta oficial (ver textoCobertura).
   Classes:
   - alta: 2 ou mais pluviômetros válidos a até raioForte km, o mais próximo a até distAlta km,
     todos com leitura de até idadeAtual min, e sem divergência de chuva/sem chuva entre eles.
   - moderada: ao menos 1 válido a até raioForte km, ou 2 ou mais a até raioMax km.
   - insuficiente: o resto.
   idadeAtual=30 (não 20): a Defesa Civil publica com 15–21 min de atraso normal (p90 = 20,9 min);
   com 20 min a classe alta perdia 36% dos casos sem ganho de acerto (backtest de 20/12/2026).
   Os limites são hipóteses de partida. A validação por ocultação (backtest_loo.mjs) testa se
   "alta" de fato acerta mais que "moderada"; ajuste os limites só com base nela. */
const MVCobertura=(()=>{
 const CFG=Object.freeze({raioForte:2,raioMax:4,distAlta:1.5,idadeAtual:30,idadeMax:60,chuva:0.5});
 const KX=Math.cos(22.9*Math.PI/180);
 const km=(a,b)=>Math.hypot((a.lon-b.lon)*KX*111.32,(a.lat-b.lat)*111.32);
 const num=v=>{if(typeof v==='string'){if(!v.trim())return null}else if(typeof v!=='number')return null;const x=Number(v);return Number.isFinite(x)&&x>=0?x:null};
 function validar(estacoes,agoraMs,cfg=CFG){
  const ok=[],fora={ausente:0,vencida:0,semHora:0,semPosicao:0};
  for(const e of estacoes||[]){
   if(!Number.isFinite(e?.lat)||!Number.isFinite(e?.lon)){fora.semPosicao++;continue}
   const v=num(e.mm1h);
   if(v===null){fora.ausente++;continue}
   if(!Number.isFinite(e.lidaMs)){fora.semHora++;continue}
   const idade=(agoraMs-e.lidaMs)/60000;
   if(idade<-5||idade>cfg.idadeMax){fora.vencida++;continue}
   ok.push({nome:e.nome,lat:e.lat,lon:e.lon,v,idade:Math.max(0,idade)});
  }
  return {ok,fora};
 }
 function estimar(pts,ponto){
  let sw=0,sv=0;
  for(const q of pts){if(q.d<0.3)return q.v;const w=1/q.d**3;sw+=w;sv+=w*q.v}
  return sw?sv/sw:null;
 }
 function avaliar(ponto,estacoes,agoraMs,cfg=CFG){
  const {ok,fora}=validar(estacoes,agoraMs,cfg);
  const comD=ok.map(q=>({...q,d:km(ponto,q)})).filter(q=>q.d<=cfg.raioMax).sort((a,b)=>a.d-b.d);
  const perto=comD.filter(q=>q.d<=cfg.raioForte);
  const molhado=perto.filter(q=>q.v>=cfg.chuva).length;
  const divergem=molhado>0&&molhado<perto.length;
  const frescas=perto.every(q=>q.idade<=cfg.idadeAtual);
  let nivel='insuficiente',motivo;
  if(perto.length>=2&&perto[0].d<=cfg.distAlta&&frescas&&!divergem){nivel='alta';motivo=`${perto.length} pluviômetros a até ${cfg.raioForte} km concordam`}
  else if(perto.length>=1||comD.length>=2){
   nivel='moderada';
   motivo=perto.length>=2&&divergem?'pluviômetros próximos divergem':perto.length>=2&&!frescas?'há leitura atrasada perto':perto.length>=2?`o mais próximo está a ${perto[0].d.toFixed(1).replace('.',',')} km`:perto.length===1?'só 1 pluviômetro a até '+cfg.raioForte+' km':`pluviômetros a mais de ${cfg.raioForte} km`;
  }else motivo=comD.length===1?`só 1 pluviômetro a até ${cfg.raioMax} km`:`nenhum pluviômetro válido a até ${cfg.raioMax} km`;
  const usadas=nivel==='insuficiente'?[]:perto.length?perto:comD;
  const estimativa=nivel==='insuficiente'?null:estimar(usadas,ponto);
  return {
   nivel,motivo,estimativa,
   chuva:estimativa===null?'inconclusivo':estimativa>=cfg.chuva?'chuva':'sem chuva registrada',
   validas:usadas.length,
   maisProximaKm:comD.length?+comD[0].d.toFixed(2):null,
   idadeMaxMin:usadas.length?Math.round(Math.max(...usadas.map(q=>q.idade))):null,
   estacoes:usadas.map(q=>q.nome),
   descartadas:fora
  };
 }
 const NOME={alta:'Cobertura alta',moderada:'Cobertura moderada',insuficiente:'Cobertura insuficiente'};
 /* Texto para interface e Brisa. oficial = {ativo:boolean,texto:string}.
    Com aviso oficial ativo, o aviso vem primeiro e nenhuma frase sugere segurança. */
 function textoCobertura(r,bairro,oficial){
  const f=v=>v.toFixed(1).replace('.',',');
  const base=r.nivel==='insuficiente'
   ?`${NOME.insuficiente} em ${bairro}: resultado inconclusivo. ${r.motivo}. Não dá para saber se está chovendo agora aí. Falta de dado não quer dizer tempo seco.`
   :`${NOME[r.nivel]} em ${bairro} (${r.motivo}; leitura mais antiga há ${r.idadeMaxMin} min). `+
    (r.chuva==='chuva'?`Chuva estimada de ${f(r.estimativa)} mm na última hora.`:`Estimativa de ${f(r.estimativa)} mm na última hora, abaixo do limiar de 0,5 mm.`);
  const cautela=r.nivel==='alta'?'':' Use como indicação, não como medida exata.';
  const exp=' (experimental)';
  if(oficial?.ativo)return `${oficial.texto} Siga sempre a orientação oficial. ${base}${cautela}${exp}`.replace(/\s+/g,' ').trim();
  return (base+cautela+exp).replace(/\s+/g,' ').trim();
 }
 return {CFG,avaliar,validar,textoCobertura,km,NOME};
})();
