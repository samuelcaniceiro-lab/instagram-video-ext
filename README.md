# Instagram Video Controls

Extensão do Chrome que coloca nos vídeos do Instagram (feed, Reels, posts abertos e Stories) uma barra de controle com **progresso**, **tempo** e **velocidade**.

## O que faz

- **Barra de progresso**: clique para pular, arraste para avançar ou voltar.
- **Tempo** atual e total do vídeo.
- **Play/pause**.
- **Velocidade** 0.5x · 1x · 1.5x · 2x: clique para escolher na lista; clique direito ou segurar alterna para a próxima.
- **Pular stories**: clique numa das barrinhas do topo dos Stories para ir direto àquele story (passe o mouse para ver o número).
- A barra aparece com o mouse sobre o vídeo e recolhe sozinha, deixando só uma linha fina de progresso. Nos Stories ela fica acima da caixa de responder e abre só na faixa de baixo do vídeo.

## Instalação

1. Baixe o `instagram-video-ext.zip` da última versão em **Releases**.
2. Extraia numa pasta fixa (o Chrome usa a pasta diretamente; não apague).
3. Abra `chrome://extensions`, ligue o **Modo do desenvolvedor** e clique em **Carregar sem compactação**, escolhendo a pasta extraída.

## Atualizar

Baixe o zip da versão nova, substitua os arquivos na mesma pasta e clique em ↻ na extensão em `chrome://extensions`.

## Estrutura

| Arquivo | Função |
|---|---|
| `manifest.json` | Manifesto (MV3) |
| `content.js` | Barra flutuante (Shadow DOM), escolha do vídeo-alvo e posicionamento |
| `core.js` | Funções puras (tempo, velocidade, escolha do alvo, recortes) |
| `bar.css.js` | CSS da barra |
