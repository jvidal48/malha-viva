import hashlib
import pathlib
import subprocess
import sys
from unittest.mock import patch
import runpy

script = pathlib.Path(__file__).resolve().parents[1]/'scripts/convites.py'
with patch('socket.socket', side_effect=AssertionError('acesso à rede')):
    itens = list(runpy.run_path(str(script))['gerar'](7))
assert len(set(itens)) == 7
for link, digest in itens:
    codigo = link.split('#avaliar=')[1]
    assert len(codigo) == 64 and hashlib.sha256(codigo.encode()).hexdigest() == digest
lines = subprocess.check_output([sys.executable,str(script),'3'],text=True).splitlines()
assert lines[-1].split(',') == [lines[i].split()[-1] for i in (1,3,5)]
assert subprocess.run([sys.executable,str(script),'0'],capture_output=True).returncode != 0
print('OK · gerador sem rede, hashes, lista para MV_CONVITES e rejeição de quantidade zero')
