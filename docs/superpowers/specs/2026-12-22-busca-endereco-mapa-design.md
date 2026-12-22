# Busca por endereço no mapa (estudo de vento e Coordenação)

Aprovado pelo dono em 2026-12-22 ("nos dois, pode fazer").

## Intenção

Achar a obra no mapa digitando o endereço (ou o CEP), em vez de procurar à mão ou copiar coordenadas de outro lugar.
Vale nos dois lugares que marcam a localização: etapa Local do estudo de vento e Coordenação → Localização.

## Decisões

- Serviço: Nominatim (OpenStreetMap), gratuito. Regras de uso respeitadas: no máximo 1 consulta por segundo para o
  sistema inteiro (fila no servidor), sem autocompletar (busca só no Enter ou no botão), identificação do programa no
  User-Agent ("SenaHub"), sem nome ou e-mail de pessoa.
- A consulta sai do SERVIDOR (Server Action `buscarEnderecoAction`, só interno, sem auditoria — é leitura de dado
  público), com cache de 24 h e tempo limite de 8 s, no molde de `lib/cep.ts`.
- Até 5 resultados, só Brasil, em pt-BR. Cada um com a precisão: número, rua, bairro, cidade ou aproximada.
- CEP sozinho (8 dígitos): o ViaCEP dá rua e cidade, o Nominatim acha o ponto.
- Escolher um resultado só preenche latitude e longitude e centraliza o mapa; nada é gravado sozinho. Aviso: ponto
  aproximado, conferir no mapa (no vento, arrastar o prédio).
- O campo abre com `Projeto.endereco`, quando houver.

## Fora

Autocompletar (proibido pelo Nominatim), busca reversa (coordenada → endereço), outro provedor.

## Abordagens consideradas

- Navegador chamando o Nominatim direto: mais simples, mas sem fila comum nem cache — vários usuários furariam o limite.
- Servidor (escolhida): fila e cache únicos, User-Agent controlado.
