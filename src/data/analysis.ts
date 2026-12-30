import type { AnalysisItem } from '../types/editor';

export const CODE_ANALYSIS_ITEMS: AnalysisItem[] = [
  {
    id: 'carousel-aspect',
    severity: 'critico',
    category: 'bug',
    title: 'Distorção de proporção e bordas pretas no Carrossel 3D',
    originalRef: 'drawCarouselPhoto() — linha 1058',
    problem:
      'O estilo Carrossel 3D desenhava a imagem com ctx.drawImage(img, -w/2 + panAmount, -h/2, w, h), esticando fotos horizontais/quadradas e deixando faixas vazias nas laterais durante o pan. O traço da borda também era cortado por ctx.clip().',
    solution:
      'Substituído por drawImageCover com zoom leve centralizado, suporte a ponto de foco (topo/centro/base), rotação, espelhamento e borda desenhada fora do recorte.',
  },
  {
    id: 'deterministic-particles',
    severity: 'critico',
    category: 'performance',
    title: 'Partículas e fantasmas não determinísticos dependentes de FPS',
    originalRef: 'drawFullFrame() — linhas 1719, 1734, 1774',
    problem:
      'particles.update() e ghosts.update() rodavam dentro de drawFullFrame(). Digitar uma legenda pausado movia as partículas, e a velocidade variava entre monitores de 60Hz e 120Hz.',
    solution:
      'Todos os 9 efeitos atmosféricos (partículas, fantasmas, neve, chuva, confete, corações, faíscas, grão e vazamento de luz) e o visualizador de áudio são funções determinísticas do tempo t.',
  },
  {
    id: 'wrap-text-dup',
    severity: 'critico',
    category: 'bug',
    title: 'Duplicação de palavras em legendas longas',
    originalRef: 'wrapTextLines() — linha 974',
    problem:
      'Quando uma palavra se repetia na frase, words.indexOf(current) retornava a primeira ocorrência em vez do índice atual, duplicando trechos na segunda linha.',
    solution:
      'Reescrita com índice numérico explícito, suportando também fonte, cor, tamanho, posição (topo/centro/base) e animações (fade, deslizar e máquina de escrever).',
  },
  {
    id: 'polaroid-transition',
    severity: 'medio',
    category: 'bug',
    title: 'Transição travada e zoom fora do centro na Polaroid e Film Strip',
    originalRef: 'drawPolaroidStyle() e drawFilmStripStyle() — linhas 1231, 1258, 1358',
    problem:
      'Na Polaroid, transProgress ficava preso em 0 durante a transição e saltava para 1 na pausa. O zoom Ken Burns expandia a partir do canto superior esquerdo (0, 0).',
    solution:
      'Interpolação suave com easedProgress real e zoom ancorado no centro com intensidade configurável (Desligado / Suave / Forte).',
  },
  {
    id: 'filmstrip-aspect',
    severity: 'medio',
    category: 'bug',
    title: 'Film Strip com fotos finas demais e salto abrupto',
    originalRef: 'drawFilmStripStyle() — linhas 1286–1336',
    problem:
      'A tira ocupava 58% da altura com fotos de 170px de largura e scrollPhase saltava entre -1 e +1 nas trocas.',
    solution:
      'Deslocamento contínuo via effectiveIndex e proporção adaptada para 9:16, 1:1 e 16:9.',
  },
  {
    id: 'import-overwrite',
    severity: 'medio',
    category: 'ux',
    title: 'Importação apagava fotos anteriores e perdia transparência',
    originalRef: 'fileInput.addEventListener("change") — linhas 751–788',
    problem:
      'Cada importação resetava fotos = [], fileInput.value nunca era limpo e toda imagem virava JPEG dataURL.',
    solution:
      'Adição incremental com arrastar e soltar, preservação de transparência PNG/WebP, revogação de ObjectURLs, duplicação de slides e histórico de desfazer/refazer (Ctrl+Z / Ctrl+Y).',
  },
  {
    id: 'cdn-and-fallback',
    severity: 'medio',
    category: 'arquitetura',
    title: 'Dependência CDN @latest sem áudio nem fallback',
    originalRef: '<script src="mediabunny@latest"> — linhas 559, 1973',
    problem:
      'Usar mediabunny@latest via CDN trazia risco de quebra, não misturava áudio e falhava em navegadores sem WebCodecs H.264.',
    solution:
      'Pacote mediabunny fixado localmente com CanvasSource, mixagem real de áudio AAC (quando suportado), cancelamento via AbortSignal e fallback automático WebM com áudio via MediaRecorder.',
  },
  {
    id: 'layout-overlap',
    severity: 'medio',
    category: 'ux',
    title: 'Créditos sobrepondo a timeline e controles ambíguos',
    originalRef: '.credits-footer / .preview-controls — linhas 347, 506–507',
    problem:
      'O rodapé fixo cobria a timeline, Play e Próxima Foto usavam o mesmo ícone e não havia scrubber nem movimentação por toque.',
    solution:
      'Estúdio modular em React + TypeScript com abas organizadas, waveform de áudio na timeline, scrubber interativo, atalhos de teclado e créditos no rodapé da barra lateral.',
  },
  {
    id: 'suite-upgrade',
    severity: 'melhoria',
    category: 'ux',
    title: 'Pacote completo de recursos de edição adicionado',
    originalRef: 'Evolução geral do estúdio',
    problem:
      'O editor original tinha poucos estilos, sem áudio, sem ajustes por foto, sem salvamento de projeto e sem captura de capa.',
    solution:
      'Agora inclui: 10 estilos visuais, trilha sonora com corte/fade/loop/sincronização e visualizador reativo, filtros e ajustes finos por foto (brilho/contraste/saturação/rotação/espelhamento/foco/fundo desfocado), transições individuais por slide, 9 efeitos atmosféricos, cartão de abertura (Intro) e final (Outro), fundo personalizado, marca d’água PNG, textos/emojis livres arrastáveis no preview, desfazer/refazer, salvar/reabrir projeto (.ursinho.json) e captura de capa PNG.',
  },
];
