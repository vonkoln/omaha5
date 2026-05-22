const HOLE_CARDS = 5;
const COMMUNITY_CARDS = 5;
const OMAHA_HOLE_USE = 2;
const OMAHA_BOARD_USE = 3;

const suits = [
  { symbol: "♠", name: "spades", red: false },
  { symbol: "♥", name: "hearts", red: true },
  { symbol: "♦", name: "diamonds", red: true },
  { symbol: "♣", name: "clubs", red: false }
];

const ranks = [
  { label: "2", value: 2 },
  { label: "3", value: 3 },
  { label: "4", value: 4 },
  { label: "5", value: 5 },
  { label: "6", value: 6 },
  { label: "7", value: 7 },
  { label: "8", value: 8 },
  { label: "9", value: 9 },
  { label: "10", value: 10 },
  { label: "J", value: 11 },
  { label: "Q", value: 12 },
  { label: "K", value: 13 },
  { label: "A", value: 14 }
];

const handNames = [
  "Carta Alta",
  "Um Par",
  "Dois Pares",
  "Trinca",
  "Sequência",
  "Flush",
  "Full House",
  "Quadra",
  "Straight Flush",
  "Royal Flush"
];

const opponentNames = [
  "muliro18",
  "rigel_poker",
  "Olchikov",
  "paulom05",
  "Phadrigh",
  "nftartist132815"
];

const opponentActionPool = ["Fold", "Call", "Raise", "Bet", "Check", "Pensando"];

const state = {
  deck: [],
  player: [],
  dealer: [],
  community: [],
  visibleCommunity: 0,
  balance: 1000,
  currentBet: 0,
  pot: 0,
  phase: "Pré-jogo",
  wins: 0,
  roundActive: false,
  lastPlayerHandName: "",
  opponents: opponentNames.map((name, index) => ({
    name,
    stack: 150000 + index * 67000 + Math.floor(Math.random() * 50000),
    action: opponentActionPool[index % opponentActionPool.length]
  }))
};

const els = {
  dealerCards: document.getElementById("dealerCards"),
  playerCards: document.getElementById("playerCards"),
  communityCards: document.getElementById("communityCards"),
  message: document.getElementById("message"),
  balance: document.getElementById("balance"),
  pot: document.getElementById("pot"),
  centerPot: document.getElementById("centerPot"),
  phase: document.getElementById("phase"),
  wins: document.getElementById("wins"),
  betInput: document.getElementById("betInput"),
  roundBadge: document.getElementById("roundBadge"),
  heroHandText: document.getElementById("heroHandText"),
  newHandBtn: document.getElementById("newHandBtn"),
  flopBtn: document.getElementById("flopBtn"),
  turnBtn: document.getElementById("turnBtn"),
  riverBtn: document.getElementById("riverBtn"),
  showdownBtn: document.getElementById("showdownBtn"),
  foldBtn: document.getElementById("foldBtn"),
  resetBtn: document.getElementById("resetBtn"),
  history: document.getElementById("history")
};

function createDeck() {
  const deck = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({
        ...rank,
        suit: suit.symbol,
        suitName: suit.name,
        red: suit.red
      });
    }
  }
  return deck;
}

function shuffle(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function draw() {
  return state.deck.pop();
}

function cardHTML(card) {
  if (!card) return '<div class="card back"></div>';

  return `
    <div class="card ${card.red ? "red" : ""}">
      <span class="rank">${card.label}</span>
      <span class="suit">${card.suit}</span>
      <span class="bottom">${card.label}</span>
    </div>
  `;
}

function renderCards(container, cards, totalSlots, hidden = false) {
  const html = [];

  for (let i = 0; i < totalSlots; i++) {
    html.push(hidden ? '<div class="card back"></div>' : cardHTML(cards[i]));
  }

  container.innerHTML = html.join("");
}

function formatNumber(value) {
  return new Intl.NumberFormat("pt-BR").format(value);
}

function renderOpponents() {
  state.opponents.forEach((opponent, index) => {
    const stackEl = document.getElementById(`opp${index}Stack`);
    if (stackEl) {
      stackEl.textContent = formatNumber(opponent.stack);
    }
  });
}

function render() {
  renderCards(els.playerCards, state.player, HOLE_CARDS, false);
  renderCards(
    els.dealerCards,
    state.dealer,
    HOLE_CARDS,
    state.roundActive && state.phase !== "Finalizado"
  );

  const visible = state.community.slice(0, state.visibleCommunity);
  renderCards(els.communityCards, visible, COMMUNITY_CARDS, false);

  els.balance.textContent = formatNumber(state.balance);
  els.pot.textContent = formatNumber(state.pot);
  els.centerPot.textContent = formatNumber(state.pot);
  els.phase.textContent = state.phase;
  els.wins.textContent = formatNumber(state.wins);

  els.roundBadge.textContent = state.roundActive
    ? `Rodada em andamento — pote ${formatNumber(state.pot)}`
    : "Aguardando aposta";

  els.heroHandText.textContent = state.lastPlayerHandName
    ? `Melhor mão: ${state.lastPlayerHandName}`
    : "Sua melhor mão aparecerá aqui.";

  els.newHandBtn.disabled = state.roundActive;
  els.flopBtn.disabled = !state.roundActive || state.visibleCommunity !== 0;
  els.turnBtn.disabled = !state.roundActive || state.visibleCommunity !== 3;
  els.riverBtn.disabled = !state.roundActive || state.visibleCommunity !== 4;
  els.showdownBtn.disabled = !state.roundActive || state.visibleCommunity !== 5;
  els.foldBtn.disabled = !state.roundActive;

  renderOpponents();
}

function setMessage(text) {
  els.message.innerHTML = text;
}

function addHistory(text) {
  const item = document.createElement("div");
  item.className = "history-item";
  item.textContent = text;
  els.history.prepend(item);
}

function validateBet() {
  const bet = Number(els.betInput.value);

  if (!Number.isFinite(bet) || bet < 10) {
    setMessage('A aposta mínima é de <strong>10 fichas</strong>.');
    return null;
  }

  if (bet > state.balance) {
    setMessage("Você não tem saldo suficiente para essa aposta.");
    return null;
  }

  return Math.floor(bet);
}

function randomizeOpponentActions() {
  state.opponents.forEach((opponent, index) => {
    opponent.action = opponentActionPool[(index + Math.floor(Math.random() * opponentActionPool.length)) % opponentActionPool.length];
  });
}

function newHand() {
  if (state.balance <= 0) {
    setMessage('Seu saldo acabou. Clique em <strong>Resetar jogo</strong> para recomeçar.');
    return;
  }

  const bet = validateBet();
  if (bet === null) return;

  state.deck = shuffle(createDeck());
  state.player = Array.from({ length: HOLE_CARDS }, () => draw());
  state.dealer = Array.from({ length: HOLE_CARDS }, () => draw());
  state.community = Array.from({ length: COMMUNITY_CARDS }, () => draw());
  state.visibleCommunity = 0;
  state.currentBet = bet;
  state.balance -= bet;
  state.pot = bet * 2;
  state.phase = "Pré-flop";
  state.roundActive = true;
  state.lastPlayerHandName = "";
  randomizeOpponentActions();

  setMessage(
    'Você recebeu 5 cartas. No Omaha, sua mão final usará <strong>exatamente 2 cartas suas</strong> e <strong>3 da mesa</strong>. Clique em <strong>Flop</strong> para continuar.'
  );

  addHistory(`Nova mão iniciada | aposta ${formatNumber(bet)}`);
  render();
}

function revealFlop() {
  state.visibleCommunity = 3;
  state.phase = "Flop";

  const currentEval = evaluateOmahaFiveCardHand(state.player, state.community.slice(0, 3).concat([state.community[3], state.community[4]]));
  state.lastPlayerHandName = currentEval.name;

  setMessage('Flop revelado. Agora clique em <strong>Turn</strong>.');
  render();
}

function revealTurn() {
  state.visibleCommunity = 4;
  state.phase = "Turn";

  const playerEval = evaluateBestPartialOmaha(state.player, state.community.slice(0, 4));
  state.lastPlayerHandName = playerEval.name;

  setMessage('Turn revelado. Agora clique em <strong>River</strong>.');
  render();
}

function revealRiver() {
  state.visibleCommunity = 5;
  state.phase = "River";

  const playerEval = evaluateOmahaFiveCardHand(state.player, state.community);
  state.lastPlayerHandName = playerEval.name;

  setMessage('River revelado. Clique em <strong>Showdown</strong> para comparar as mãos.');
  render();
}

function fold() {
  const lost = state.currentBet;

  state.roundActive = false;
  state.phase = "Finalizado";
  state.pot = 0;
  state.lastPlayerHandName = "";

  setMessage(`Você desistiu da mão e perdeu <strong>${formatNumber(lost)}</strong> fichas.`);
  addHistory(`Desistência: -${formatNumber(lost)} fichas`);
  render();
}

function showdown() {
  const playerEval = evaluateOmahaFiveCardHand(state.player, state.community);
  const dealerEval = evaluateOmahaFiveCardHand(state.dealer, state.community);
  const comparison = compareHands(playerEval, dealerEval);

  state.roundActive = false;
  state.phase = "Finalizado";
  state.lastPlayerHandName = playerEval.name;

  let resultText = "";

  if (comparison > 0) {
    state.balance += state.pot;
    state.wins++;
    resultText = `Você venceu! Ganhou <strong>${formatNumber(state.pot)}</strong> fichas.`;
    addHistory(`Vitória: ${playerEval.name} venceu ${dealerEval.name} | +${formatNumber(state.pot)}`);
  } else if (comparison < 0) {
    resultText = `Dealer venceu. Você perdeu <strong>${formatNumber(state.currentBet)}</strong> fichas.`;
    addHistory(`Derrota: ${playerEval.name} perdeu para ${dealerEval.name} | -${formatNumber(state.currentBet)}`);
  } else {
    state.balance += state.currentBet;
    resultText = `Empate. Sua aposta de <strong>${formatNumber(state.currentBet)}</strong> fichas voltou para o saldo.`;
    addHistory(`Empate: ${playerEval.name} x ${dealerEval.name}`);
  }

  setMessage(`
    ${resultText}<br>
    Sua mão: <strong>${playerEval.name}</strong><br>
    Dealer: <strong>${dealerEval.name}</strong><br>
    <small>Regra aplicada: exatamente 2 cartas da mão + 3 cartas da mesa.</small>
  `);

  state.pot = 0;
  render();
}

function resetGame() {
  state.deck = [];
  state.player = [];
  state.dealer = [];
  state.community = [];
  state.visibleCommunity = 0;
  state.balance = 1000;
  state.currentBet = 0;
  state.pot = 0;
  state.phase = "Pré-jogo";
  state.wins = 0;
  state.roundActive = false;
  state.lastPlayerHandName = "";

  els.history.innerHTML = "";

  setMessage('Jogo resetado. Defina sua aposta e clique em <strong>Nova mão</strong>.');
  render();
}

function combinations(cards, size) {
  const result = [];

  function walk(start, combo) {
    if (combo.length === size) {
      result.push(combo);
      return;
    }

    for (let i = start; i < cards.length; i++) {
      walk(i + 1, [...combo, cards[i]]);
    }
  }

  walk(0, []);
  return result;
}

function evaluateBestPartialOmaha(holeCards, boardCards) {
  if (boardCards.length < 3) {
    return { name: "Aguardando mais cartas", rank: -1, tiebreakers: [] };
  }

  const boardUse = Math.min(OMAHA_BOARD_USE, boardCards.length);
  const holeCombos = combinations(holeCards, OMAHA_HOLE_USE);
  const boardCombos = combinations(boardCards, boardUse);
  let best = null;

  for (const holeCombo of holeCombos) {
    for (const boardCombo of boardCombos) {
      if (holeCombo.length + boardCombo.length !== 5) continue;
      const evaluated = evaluateFiveCards([...holeCombo, ...boardCombo]);
      if (!best || compareHands(evaluated, best) > 0) {
        best = evaluated;
      }
    }
  }

  return best || { name: "Aguardando mais cartas", rank: -1, tiebreakers: [] };
}

function evaluateOmahaFiveCardHand(holeCards, boardCards) {
  const holeCombos = combinations(holeCards, OMAHA_HOLE_USE);
  const boardCombos = combinations(boardCards, OMAHA_BOARD_USE);
  let best = null;

  for (const holeCombo of holeCombos) {
    for (const boardCombo of boardCombos) {
      const evaluated = evaluateFiveCards([...holeCombo, ...boardCombo]);
      if (!best || compareHands(evaluated, best) > 0) {
        best = evaluated;
      }
    }
  }

  return best;
}

function evaluateFiveCards(cards) {
  const values = cards.map(card => card.value).sort((a, b) => b - a);
  const suitsInHand = cards.map(card => card.suit);
  const isFlush = suitsInHand.every(suit => suit === suitsInHand[0]);

  const uniqueValues = [...new Set(values)].sort((a, b) => b - a);
  const straightHigh = getStraightHigh(uniqueValues);
  const isStraight = straightHigh !== null;

  const counts = {};
  for (const value of values) {
    counts[value] = (counts[value] || 0) + 1;
  }

  const groups = Object.entries(counts)
    .map(([value, count]) => ({ value: Number(value), count }))
    .sort((a, b) => b.count - a.count || b.value - a.value);

  if (isStraight && isFlush && straightHigh === 14) {
    return makeResult(9, [14]);
  }

  if (isStraight && isFlush) {
    return makeResult(8, [straightHigh]);
  }

  if (groups[0].count === 4) {
    const quad = groups[0].value;
    const kicker = groups.find(group => group.value !== quad).value;
    return makeResult(7, [quad, kicker]);
  }

  if (groups[0].count === 3 && groups[1].count === 2) {
    return makeResult(6, [groups[0].value, groups[1].value]);
  }

  if (isFlush) {
    return makeResult(5, values);
  }

  if (isStraight) {
    return makeResult(4, [straightHigh]);
  }

  if (groups[0].count === 3) {
    const trip = groups[0].value;
    const kickers = groups
      .filter(group => group.value !== trip)
      .map(group => group.value)
      .sort((a, b) => b - a);

    return makeResult(3, [trip, ...kickers]);
  }

  if (groups[0].count === 2 && groups[1].count === 2) {
    const pairs = groups
      .filter(group => group.count === 2)
      .map(group => group.value)
      .sort((a, b) => b - a);

    const kicker = groups.find(group => group.count === 1).value;
    return makeResult(2, [...pairs, kicker]);
  }

  if (groups[0].count === 2) {
    const pair = groups[0].value;
    const kickers = groups
      .filter(group => group.value !== pair)
      .map(group => group.value)
      .sort((a, b) => b - a);

    return makeResult(1, [pair, ...kickers]);
  }

  return makeResult(0, values);
}

function getStraightHigh(uniqueValues) {
  const values = [...uniqueValues];

  if (values.includes(14)) values.push(1);

  for (let i = 0; i <= values.length - 5; i++) {
    const slice = values.slice(i, i + 5);
    const isSequence = slice.every((value, index) => index === 0 || value === slice[index - 1] - 1);
    if (isSequence) return slice[0] === 1 ? 5 : slice[0];
  }

  const wheel = [14, 5, 4, 3, 2];
  if (wheel.every(value => uniqueValues.includes(value))) return 5;

  return null;
}

function makeResult(rank, tiebreakers) {
  return {
    rank,
    name: handNames[rank],
    tiebreakers
  };
}

function compareHands(a, b) {
  if (a.rank !== b.rank) return a.rank - b.rank;

  const max = Math.max(a.tiebreakers.length, b.tiebreakers.length);

  for (let i = 0; i < max; i++) {
    const av = a.tiebreakers[i] || 0;
    const bv = b.tiebreakers[i] || 0;

    if (av !== bv) return av - bv;
  }

  return 0;
}

els.newHandBtn.addEventListener("click", newHand);
els.flopBtn.addEventListener("click", revealFlop);
els.turnBtn.addEventListener("click", revealTurn);
els.riverBtn.addEventListener("click", revealRiver);
els.showdownBtn.addEventListener("click", showdown);
els.foldBtn.addEventListener("click", fold);
els.resetBtn.addEventListener("click", resetGame);

render();
