// Projeto privado e exclusivo do titular. O token nunca entra no código.
const ENDPOINT = 'https://api.github.com/repos/jvidal48/malha-viva/actions/workflows/ponte.yml/dispatches';

function disparar() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const token = props.getProperty('MV_GITHUB_TOKEN');
    if (!token) throw Error('Configure MV_GITHUB_TOKEN nas propriedades do script.');
    const now = Date.now();
    if (Number(props.getProperty('MV_ULTIMO_OK')) > now - 5 * 60000) return;
    const response = UrlFetchApp.fetch(ENDPOINT, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'Authorization': 'Bearer ' + token,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2026-03-10'
      },
      followRedirects: false,
      muteHttpExceptions: true,
      payload: JSON.stringify({ref: 'main'})
    });
    const code = response.getResponseCode();
    if (![200,204].includes(code)) throw Error('GitHub HTTP ' + code + '. Verifique permissão, validade e limites. Sem repetição imediata.');
    props.setProperty('MV_ULTIMO_OK',String(now));
    console.log('Solicitação aceita · HTTP ' + code + ' · confirme a coleta na branch data');
  } finally {
    lock.releaseLock();
  }
}

function parar() {
  ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='disparar')
    .forEach(t=>ScriptApp.deleteTrigger(t));
}

function instalar() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('MV_GITHUB_TOKEN') || !props.getProperty('MV_ULTIMO_OK'))
    throw Error('Execute disparar manualmente e confira o resultado primeiro.');
  parar();
  ScriptApp.newTrigger('disparar').timeBased().everyMinutes(10).create();
}
