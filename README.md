<div align="center">

# 🐝 Swarm Divide

**Duas colônias de boids idênticas, lado a lado — uma em Rust/WebAssembly, a outra em JavaScript puro — competindo ao vivo sob a mesma carga**

![Rust](https://img.shields.io/badge/Rust-000000?style=flat&logo=rust&logoColor=white)
![WebAssembly](https://img.shields.io/badge/WebAssembly-654FF0?style=flat&logo=webassembly&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

![Demo do Swarm Divide — duas colônias de criaturas luminosas, uma em Rust/Wasm e outra em JavaScript](./docs/demo.gif)

</div>

Duas colônias idênticas de criaturas luminosas, lado a lado. Uma roda em
**Rust compilado para WebAssembly**, a outra em **JavaScript puro**. As
duas seguem as mesmas regras de bando (boids) e reagem aos mesmos
estímulos — mas conforme a densidade do enxame cresce, uma continua
fluida e a outra engasga visivelmente, ao vivo, na tela.

> Projeto de portfólio construído pra demonstrar, de forma visual e
> interativa, o motivo real de WebAssembly ser mais previsível que
> JavaScript sob carga: não é só "mais rápido" — é a ausência de pausas
> de garbage collector no meio do trabalho pesado.

**[Demo ao vivo →](https://swarm-divide.onrender.com)**

---

## Por que esse projeto existe

Comecei esse projeto enquanto estava aprendendo Rust do zero. Já tinha
lido sobre WebAssembly em teoria, mas queria validar na prática onde e
por que a diferença de performance em relação ao JavaScript realmente
aparece, em vez de repetir a afirmação genérica de que "Rust é mais
rápido".

Escolhi comparar contra JavaScript porque é a linguagem que eu já
domino no dia a dia — então cada diferença que eu via na prática eu
conseguia relacionar direto com o que já sabia. O resultado é esse
laboratório visual: em vez de um benchmark com números numa tabela, duas
colônias vivas, lado a lado, mostrando a diferença acontecer.

## O conceito

Um número de FPS sozinho comparando duas linguagens não mostra a causa
da diferença. Esse projeto expõe a causa raiz — as pausas de garbage
collector — ao vivo, na própria animação, em vez de só reportar um
resultado final.

Aqui, cada colônia é uma câmara suspensa com dezenas a milhares de
partículas-luz. Clique dentro de uma câmara pra criar até 3 pontos que
atraem ou repelem o enxame, suba o slider de densidade, e observe: a
câmara Rust/Wasm mantém o mesmo ritmo de cálculo o tempo todo, enquanto
a câmara JavaScript acumula pausas visíveis (um flash vermelho na tela,
marcado também no gráfico) quando o coletor de lixo do motor entra em
ação.

## Como usar

- **Clique dentro de uma câmara** pra criar um ponto de atração (arraste
  o enxame pra perto) ou repulsão (empurra o enxame pra longe) —
  até 3 pontos simultâneos por colônia
- **Slider de densidade** controla quantas criaturas existem em cada
  colônia, de dezenas até milhares
- **Tour guiado** (botão no canto superior) explica cada elemento da
  tela na primeira visita — HUD de FPS, marcação de picos de GC, e os
  controles acima

## Arquitetura

```mermaid
flowchart TD
    A["Worker: Rust/Wasm (thread dedicada)<br/>grid espacial + regras de boids<br/>a cada passo (~60/s, autopaced)"]
    B["Worker: JavaScript (thread dedicada)<br/>mesma lógica de boids, escrita de<br/>forma 'ingênua' (aloca objetos novos<br/>a cada frame)"]
    C["Thread principal (React)<br/>requestAnimationFrame → desenha as últimas posições<br/>recebidas de cada worker, sem esperar por nenhuma<br/>das duas — uma engasgando não trava o desenho da outra"]

    A -->|"postMessage (Float32Array transferido)"| C
    B -->|"postMessage (Float32Array transferido)"| C
```

Cada colônia roda numa **Web Worker própria** — não só o cálculo, mas o
próprio ritmo de execução (`setTimeout` autoajustado, mirando 60
passos/s) fica isolado da thread principal. Isso importa porque, sem
essa separação, o desenho pesado no Canvas 2D acaba compartilhando a
mesma fila de execução do cálculo: em densidade alta, a simulação que
"parece" mais lenta pode só estar sendo atrasada pelo desenho, não pelo
motor da linguagem em si.

## Decisões técnicas

- **Grid espacial em vez de força bruta O(n²)** — cada criatura só checa vizinhos das células próximas, com teto de vizinhos por criatura
- **Seed compartilhada entre as duas colônias** — mesmo PRNG (Mulberry32) em Rust e TypeScript, pra garantir que a diferença visual seja performance, não aleatoriedade
- **Buffers reaproveitados no worker do Wasm** — pool de `Float32Array` devolvido a cada frame, evitando pressão de GC também no worker do Rust
- **Detecção de pico com dois critérios** — piso absoluto de tempo por passo **ou** 2.5× a média móvel dos últimos 30 passos

## Números reais

| Cenário | Resultado |
|---|---|
| 3000 criaturas, força bruta O(n²) | ~28.6ms/frame |
| 3000 criaturas, com grid espacial | ~4.1ms/frame (**~7x mais rápido**) |
| 3000 criaturas aglomeradas no poço de luz, com teto de vizinhos | ~2.1ms/frame |
| Escala testada até 15000 criaturas (grid) | ~79ms/frame |
| 5000 criaturas, Rust/Wasm vs JavaScript | ~2–3x mais lento no JS, em média |
| Pico de pausa de GC (JS) sob densidade alta | até ~60ms num único passo, contra ~2-4ms do Rust no mesmo instante |

## Stack

| Camada | Tecnologia |
|---|---|
| Lógica pesada (boids, grid espacial) | Rust |
| Compilação pra Wasm | wasm-pack + wasm-bindgen |
| Frontend | React + TypeScript + Vite |
| Renderização | Canvas 2D |
| Concorrência | Web Workers dedicadas (uma por colônia) |
| Gráfico de performance | Recharts |
| Ambiente visual | Three.js (starfield de fundo) |
| Testes | `cargo test` (Rust) + Jest/RTL (componentes) |

## Rodando localmente

Pré-requisitos: [Rust](https://rustup.rs/) + `wasm-pack`, e Node.js 20+.

```bash
# 1. Compilar a simulação Rust para WebAssembly
cd rust-sim
wasm-pack build --target web --out-dir ../web/src/wasm

# 2. Instalar dependências e subir o frontend
cd ../web
npm install
npm run dev
```

O diretório `web/src/wasm` é gerado pelo passo 1 e não fica versionado
no repositório (está no `.gitignore`) — é preciso rodar o `wasm-pack
build` antes do `npm run dev` funcionar.

## Testes

```bash
# Rust — regras de boids, grid espacial, PRNG, atração/repulsão (15 testes)
cd rust-sim && cargo test

# Componentes React (5 testes)
cd web && npm test
```

## Estrutura

```
swarm-divide/
├── rust-sim/           # crate Rust — struct Swarm, boids, grid espacial
│   └── src/lib.rs
├── web/                # React app
│   └── src/
│       ├── components/  # Canvas das colônias, controles, HUD, tour guiado
│       ├── sim/          # simulação JS equivalente + workers de cada colônia
│       └── wasm/         # bindings gerados pelo wasm-pack (não versionado)
└── README.md
```

## O que ficou de fora (de propósito)

- **`OffscreenCanvas`** — o desenho ainda acontece na thread principal. Em densidades extremas (8000+ partículas), isso pode virar gargalo compartilhado independente da linguagem, mas não é necessário pra demonstrar o ponto central do projeto.

## Licença

[MIT](./LICENSE)

---

Feito por **Marcelo Henrique** — [GitHub](https://github.com/BanjoInertia) · [LinkedIn](https://www.linkedin.com/in/marcelo-ramos-8412202b5) · [Portfólio](https://portifolio-banjo-inertia.netlify.app)
