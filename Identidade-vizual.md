# Guia de Identidade Visual — Reparo Expresso

Documento de referência da paleta de cores, tipografia e padrões visuais do aplicativo **Reparo Expresso**.

**Versão:** 1.0 · **Data:** junho/2026  
**Conceito:** *Dark Industrial — Electric Amber* (Industrial escuro com âmbar elétrico)

---

## 1. Essência da marca

### O que queremos transmitir

| Atributo | Descrição |
|----------|-----------|
| **Tom** | Profissional, técnico, confiável |
| **Sensação** | Painel digital de oficina moderna |
| **Público** | Clientes, prestadores de serviço, parceiros e equipe admin |
| **Diferencial visual** | Fundo escuro + destaque âmbar brilhante |

### Metáfora visual

Imagine um **painel de controle industrial** à noite: superfícies escuras, textura sutil de grade (como placa de circuito) e **luzes âmbar** indicando onde clicar, o que está ativo e o que é importante.

O app **não** deve parecer lúdico, infantil ou genérico. Emojis foram substituídos por **ícones lineares** (Lucide) para reforçar seriedade.

---

## 2. Paleta de cores

As cores principais vivem em `src/index.css` como variáveis CSS e são usadas em todo o sistema via Tailwind (`primary`, `background`, `muted`, etc.).

### 2.1 Cores da marca

| Nome | HSL | Hex aprox. | Uso |
|------|-----|------------|-----|
| **Primary (Âmbar)** | `hsl(45, 96%, 53%)` | `#FBBF24` | Botões principais, abas ativas, preços, foco, ícones ativos |
| **Primary Foreground** | `hsl(222, 22%, 7%)` | `#0E1117` | Texto sobre botão âmbar |

> O **âmbar é a cor-símbolo** do Reparo Expresso. Use com moderação: destaque ações e estados importantes, não pinte telas inteiras.

### 2.2 Fundos e superfícies

| Nome | HSL | Hex aprox. | Uso |
|------|-----|------------|-----|
| **Background** | `hsl(222, 22%, 7%)` | `#0E1117` | Fundo geral das páginas |
| **Card** | `hsl(222, 20%, 11%)` | `#161A22` | Cards, painéis, área central |
| **Secondary** | `hsl(222, 14%, 17%)` | `#252A33` | Blocos secundários, faixas |
| **Muted** | `hsl(222, 14%, 14%)` | `#1E2229` | Áreas discretas |
| **Border** | `hsl(222, 14%, 20%)` | `#2D333D` | Divisórias e contornos |
| **Input** | `hsl(222, 14%, 17%)` | `#252A33` | Campos de formulário e busca |

### 2.3 Texto

| Nome | HSL | Hex aprox. | Uso |
|------|-----|------------|-----|
| **Foreground** | `hsl(46, 18%, 93%)` | `#EEECE6` | Títulos e texto principal |
| **Secondary Foreground** | `hsl(46, 12%, 82%)` | `#D4D0C8` | Texto secundário |
| **Muted Foreground** | `hsl(222, 8%, 50%)` | `#767B84` | Placeholders, legendas, hints |

### 2.4 Alertas e ações críticas

| Nome | HSL | Hex aprox. | Uso |
|------|-----|------------|-----|
| **Destructive** | `hsl(4, 84%, 58%)` | `#EF4444` | Excluir, erro, ação perigosa |

### 2.5 Cores de apoio (componentes)

Usadas diretamente em partes específicas da interface:

| Cor | Onde aparece |
|-----|--------------|
| **Zinc 950 / 900** | Cards de serviço (gradiente escuro) |
| **White / 10%** | Bordas sutis em cards |
| **Amber 400** | Preços, badges, hover, brilhos |
| **Red 500** | Favoritos (coração marcado) |
| **Sky / Orange / Violet** | Status de pedidos em andamento |

### 2.6 Status de pedidos (cliente)

| Status | Cor | Significado visual |
|--------|-----|-------------------|
| Aguardando | Âmbar | Procurando prestador |
| Aceito | Azul céu | Prestador confirmado |
| A caminho | Laranja | Deslocamento |
| Em execução | Primary (âmbar) | Serviço em andamento |
| Em espera | Âmbar | Aguardando peças |
| Agendado | Violeta | Data marcada |

### 2.7 Gráficos (admin / dashboards)

| Token | Cor |
|-------|-----|
| chart-1 | Âmbar (primary) |
| chart-2 | Azul |
| chart-3 | Verde |
| chart-4 | Roxo |
| chart-5 | Laranja |

---

## 3. Tipografia

| Papel | Fonte | Classe CSS | Características |
|-------|--------|------------|-----------------|
| **Títulos e rótulos** | Bebas Neue | `font-display` | Maiúsculas, espaçamento largo, impacto |
| **Texto corrido e UI** | DM Sans | `font-body` | Legível, moderna, neutra |

**Fontes carregadas via Google Fonts** (ver `src/index.css`).

### Hierarquia recomendada

- **Abas principais:** Bebas Neue, `text-xs`, `tracking-widest`, UPPERCASE  
- **Títulos de seção:** Bebas Neue, `text-sm` a `text-lg`, UPPERCASE  
- **Corpo / botões / cards:** DM Sans, `text-xs` a `text-base`  
- **Preços e badges:** DM Sans, `text-[10px]` a `text-[11px]`, negrito  

---

## 4. Logotipo e assets

| Arquivo | Caminho | Uso |
|---------|---------|-----|
| Logo título | `/logo-titulo.png` | Login, splash, hero |
| Logo escudo | `/logo-re-transparente.png` | Variante transparente |
| Logo navbar | `/logo.png` | Barra superior |

### Tratamento do logo

- Sempre sobre **fundo escuro**
- Pode usar **glow âmbar** ao redor: `drop-shadow` / `bg-amber-500/20 blur-2xl`
- Não distorcer proporções; usar `object-contain`

Referência de código: `src/lib/brandAssets.js`, `src/components/ui/BrandTitleLogo.jsx`

---

## 5. Formas, bordas e espaçamento

| Elemento | Valor | Classe Tailwind típica |
|----------|-------|------------------------|
| Raio base | 8px | `rounded-lg` (`--radius: 0.5rem`) |
| Cards médios | 12px | `rounded-xl` |
| Cards grandes / modais | 16px | `rounded-2xl` |
| Badges de preço | Pílula | `rounded-full` |
| Gap entre cards (catálogo) | 10–12px | `gap-2.5`, `gap-3` |

---

## 6. Texturas e efeitos especiais

Classes utilitárias definidas em `src/index.css`:

| Classe | Descrição | Onde usar |
|--------|-----------|-----------|
| `circuit-bg` | Grade fina âmbar (24×24px) | Painel principal da Home |
| `stripe-diagonal` | Listras diagonais âmbar suaves | Fundos decorativos |
| `amber-glow` | Brilho âmbar externo | Destaques pontuais |
| `amber-glow-sm` | Brilho menor | Elementos compactos |
| `card-section` | Card com gradiente âmbar + borda + sombra | Seções premium |
| `card-glow` | Variante mais intensa | CTAs importantes |
| `card-subtle` | Card discreto aninhado | Listas internas |
| `card-glass` | Vidro fosco + blur | Modais e overlays |
| `input-elevated` | Campo com mais contraste | Formulários |

### Sombras típicas (cards de serviço)

- Repouso: borda `white/10`
- Hover: borda `amber-400/35` + sombra escura
- Selecionado: `shadow-[0_0_28px_rgba(245,158,11,0.22)]`

---

## 7. Componentes de referência

### Botão primário
- Fundo: `bg-primary` (âmbar)
- Texto: `text-primary-foreground` (escuro)
- Hover: `bg-primary/90`

### Botão / aba inativa
- Fundo: `bg-muted` ou transparente
- Texto: `text-muted-foreground`

### Card de serviço (cliente)
- Gradiente: `from-zinc-950/90 via-zinc-900/80 to-zinc-950/95`
- Preço: badge âmbar (`text-amber-400`, `bg-amber-400/10`)
- Ícone de favorito: coração vermelho quando ativo

### Campo de busca
- Ícone lupa: âmbar suave (`text-primary/60`)
- Fundo: `bg-secondary/40`
- Foco: anel âmbar (`ring-primary/40`)

### Abas de navegação (Cliente, Prestador, Ganhe)
- Ativa: texto âmbar + borda inferior âmbar + fundo `primary/8`
- Ícones Lucide, traço 2.25, alinhados ao texto

---

## 8. Ícones

| Regra | Detalhe |
|-------|---------|
| Biblioteca | **Lucide React** |
| Estilo | Lineares, monocromáticos |
| Traço | `strokeWidth={2.25}` |
| Ativo | `text-primary` ou `text-amber-400` |
| Inativo | `text-muted-foreground` |
| Evitar | Emojis na interface principal |

---

## 9. Animações

- Biblioteca: **Framer Motion**
- Uso: entradas suaves (`opacity`, `y`), hover leve nos cards (`y: -3`)
- Pulsações: indicadores de status ativo (pedidos em andamento)
- Princípio: **sutil e funcional**, não exagerado

---

## 10. Modo claro / escuro

O tema **padrão já é escuro**. Existe variante `.dark` ligeiramente mais profunda, mas a cor **primary âmbar permanece igual** em ambos — a identidade não muda.

---

## 11. Boas práticas (Do / Don't)

### Faça ✅

- Use âmbar para **uma ação principal** por área
- Mantenha fundos escuros e texto claro
- Use Bebas Neue só em títulos e rótulos curtos
- Prefira ícones Lucide a emojis
- Use `circuit-bg` no painel central para reforçar identidade

### Evite ❌

- Fundos brancos ou claros (quebram a identidade)
- Muitas cores vibrantes ao mesmo tempo
- Gradientes roxo/rosa genéricos de “app de IA”
- Emojis em navegação e botões principais
- Texto longo em Bebas Neue (difícil de ler)

---

## 12. Referência rápida (copiar para designers)

```
Marca / Primary:     #FBBF24   hsl(45, 96%, 53%)
Fundo:               #0E1117   hsl(222, 22%, 7%)
Card:                #161A22   hsl(222, 20%, 11%)
Texto principal:     #EEECE6   hsl(46, 18%, 93%)
Texto secundário:    #767B84   hsl(222, 8%, 50%)
Erro:                #EF4444   hsl(4, 84%, 58%)

Fonte título:  Bebas Neue
Fonte corpo:   DM Sans

Ícones:        Lucide (stroke 2.25)
Conceito:      Dark Industrial — Electric Amber
```

---

## 13. Onde está no código

| Item | Arquivo |
|------|---------|
| Variáveis de cor | `src/index.css` |
| Config Tailwind | `tailwind.config.js` |
| Logos | `public/logo*.png`, `src/lib/brandAssets.js` |
| Cards de serviço | `src/components/offered-services/OfferedServiceCard.jsx` |
| Home / abas | `src/pages/Home.jsx` |
| Catálogo | `src/components/offered-services/OfferedServicesCatalog.jsx` |

---

*Documento gerado com base no código-fonte do Reparo Expresso. Para alterações na identidade, atualize primeiro `src/index.css` e este guia em conjunto.*
