"""Gera convites privados localmente. Não redirecione a saída para o repositório."""
import argparse
import hashlib
import secrets

BASE = 'https://malha-viva-niteroi-demo.grandmandrill16.chatgpt.site/'


def gerar(n):
    for _ in range(n):
        codigo = secrets.token_hex(32)
        yield BASE + '#avaliar=' + codigo, hashlib.sha256(codigo.encode('ascii')).hexdigest()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('n', type=int, help='quantidade positiva de convites')
    args = parser.parse_args()
    if args.n <= 0:
        parser.error('Use uma quantidade positiva.')
    hashes = []
    for i, (link, resumo) in enumerate(gerar(args.n), 1):
        print(f'Convite {i}  {link}')
        print(f'Identificador {i}  {resumo}')
        hashes.append(resumo)
    print('MV_CONVITES')
    print(','.join(hashes))
