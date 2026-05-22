const HOLE_CARDS = 5;
const COMMUNITY_CARDS = 5;
const OMAHA_HOLE_USE = 2;
const OMAHA_BOARD_USE = 3;

const STARTING_STACK = 1000;
const DEALER_STARTING_STACK = 1000;
const SMALL_BLIND = 10;
const BIG_BLIND = 20;
const ACTION_SECONDS = 12;

const suits = [
  { symbol: "♠", red: false },
  { symbol: "♥", red: true },
  { symbol: "♦", red: true },
  { symbol: "♣", red: false }
];

const ranks = [
  { label: "2", value: 2 }, { label: "3", value: 3 }, { label: "4", value: 4 },
  { label: "5", value: 5 }, { label: "6", value: 6 }, { label: "7", value: 7 },
  { label: "8", value: 8 }, { label: "9", value: 9 }, { label: "10", value: 10 },
  { label: "J", value: 11 }, { label: "Q", value: 12 }, { label: "K", value: 13 },
  { label: "A", value: 14 }
];

const handNames = [
  "Carta Alta", "Um Par", "Dois Pares", "Trinca", "Sequência",
  "Flush", "Full House", "Quadra", "Straight Flush", "Royal Flush"
];

const state = {
  deck: [],
  player: [],
  dealer: [],
  community: [],
  visibleCommunity: 0,
  balance: STARTING_STACK,
  dealerStack: DEALER_STARTING_STACK,
  pot: 0,
  phase: "Pré-jogo",
  wins: 0,
  roundActive: false,
  toCall: 0,
  lastPlayerHandName: "",
  timer: null,
  timeLeft: 0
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
  dealerStack: document.getElementById("dealerStack"),
  dealerAction: document.getElementById("dealerAction"),
  betInput: document.getElementById("betInput"),
  roundBadge: document.getElementById("roundBadge"),
  heroHandText: document.getElementById("heroHandText"),
  heroState: document.getElementById("heroState"),
  timerText: document.getElementById("timerText"),
  timerProgress: document.getElementById("timerProgress"),
  newHandBtn: document.getElementById("newHandBtn"),
  checkCallBtn: document.getElementById("checkCallBtn"),
  raiseBtn: document.getElementById("raiseBtn"),
  allInBtn: document.getElementById("allInBtn"),
  foldBtn: document.getElementById("foldBtn"),
  showdownBtn: document.getElementById("showdownBtn"),
  resetBtn: document.getElementById("resetBtn"),
  history: document.getElementById("history")
};

function createDeck() {
  const deck = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ ...rank, suit: suit.symbol, red: suit.red });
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

function formatNumber(value) {
  return new Intl.NumberFormat("pt-BR").format(Math.max(0, Math.floor(value)));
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

function render() {
  renderCards(els.playerCards, state.player, HOLE_CARDS, false);

  const dealerHidden = state.roundActive && state.phase !== "Showdown" && state.phase !== "Finalizado";
  renderCards(els.dealerCards, state.dealer, HOLE_CARDS, dealerHidden);

  const visibleBoard = state.community.slice(0, state.visibleCommunity);
  renderCards(els.communityCards, visibleBoard, COMMUNITY_CARDS, false);

  els.balance.textContent = formatNumber(state.balance);
  els.dealerStack.textContent = formatNumber(state.dealerStack);
  els.pot.textContent = formatNumber(state.pot);
  els.centerPot.textContent = formatNumber(state.pot);
  els.phase.textContent = state.phase;
  els.wins.textContent = formatNumber(state.wins);

  els.roundBadge.textContent = state.roundActive ? "Sua vez" : "Aguardando";
  els.heroState.textContent = state.roundActive
    ? state.toCall > 0
      ? `Pagar ${formatNumber(state.toCall)} para continuar`
      : "Você pode pedir mesa ou aumentar"
    : "Aguardando nova mão";

  els.heroHandText.textContent = state.lastPlayerHandName
    ? `Melhor mão: ${state.lastPlayerHandName}`
    : "Sua melhor mão aparecerá aqui.";

  els.newHandBtn.disabled = state.roundActive;
  els.checkCallBtn.disabled = !state.roundActive;
  els.raiseBtn.disabled = !state.roundActive || state.balance <= state.toCall;
  els.allInBtn.disabled = !state.roundActive || state.balance <= 0;
  els.foldBtn.disabled = !state.roundActive;
  els.showdownBtn.disabled = !state.roundActive || state.visibleCommunity < 5;

  els.checkCallBtn.textContent = state.toCall > 0
    ? `Call ${formatNumber(state.toCall)}`
    : "Check";

  if (!state.roundActive) stopTimer();
}

function startTimer() {
  stopTimer();
  if (!state.roundActive) return;

  state.timeLeft = ACTION_SECONDS;
  updateTimerUI();

  state.timer = setInterval(() => {
    state.timeLeft -= 1;
    updateTimerUI();

    if (state.timeLeft <= 0) {
      if (state.toCall > 0) fold(true);
      else checkOrCall(true);
    }
  }, 1000);
}

function stopTimer() {
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
  els.timerText.textContent = "--";
  setTimerProgress(0);
}

function updateTimerUI() {
  els.timerText.textContent = String(state.timeLeft).padStart(2, "0");
  setTimerProgress(state.timeLeft / ACTION_SECONDS);
}

function setTimerProgress(percent) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  els.timerProgress.style.strokeDasharray = circumference;
  els.timerProgress.style.strokeDashoffset = circumference * (1 - percent);
}

function validateRaise() {
  const raise = Number(els.betInput.value);

  if (!Number.isFinite(raise) || raise < BIG_BLIND) {
    setMessage(`O raise mínimo é de <strong>${BIG_BLIND}</strong> fichas.`);
    return null;
  }

  const total = state.toCall + Math.floor(raise);

  if (total > state.balance) {
    setMessage("Você não tem fichas suficientes para esse call + raise. Use All In ou reduza o valor.");
    return null;
  }

  return Math.floor(raise);
}

function postBlind(player, amount) {
  if (player === "hero") {
    const paid = Math.min(state.balance, amount);
    state.balance -= paid;
    state.pot += paid;
    return paid;
  }

  const paid = Math.min(state.dealerStack, amount);
  state.dealerStack -= paid;
  state.pot += paid;
  return paid;
}

function newHand() {
  if (state.balance <= BIG_BLIND) {
    setMessage("Seu stack está baixo demais para postar o big blind. Clique em Resetar jogo.");
    return;
  }

  stopTimer();

  state.deck = shuffle(createDeck());
  state.player = Array.from({ length: HOLE_CARDS }, () => draw());
  state.dealer = Array.from({ length: HOLE_CARDS }, () => draw());
  state.community = Array.from({ length: COMMUNITY_CARDS }, () => draw());

  state.visibleCommunity = 0;
  state.pot = 0;
  state.toCall = 0;
  state.phase = "Pré-flop";
  state.roundActive = true;
  state.lastPlayerHandName = "";

  const dealerBlind = postBlind("dealer", SMALL_BLIND);
  const heroBlind = postBlind("hero", BIG_BLIND);

  els.dealerAction.textContent = `SB ${formatNumber(dealerBlind)}`;
  els.dealerAction.className = "blue";

  addHistory(`Nova mão: dealer SB ${formatNumber(dealerBlind)}, você BB ${formatNumber(heroBlind)}.`);
  setMessage("Cartas distribuídas. Você está no big blind. Pode dar <strong>Check</strong>, aumentar ou ir All In.");

  render();
  startTimer();
}

function dealerOpenAction() {
  if (!state.roundActive) return;

  if (state.dealerStack <= 0) {
    els.dealerAction.textContent = "All In";
    els.dealerAction.className = "red";
    state.toCall = 0;
    return;
  }

  const roll = Math.random();

  if (roll < 0.48) {
    state.toCall = 0;
    els.dealerAction.textContent = "Check";
    els.dealerAction.className = "";
    setMessage(`Dealer deu <strong>Check</strong>. Sua ação.`);
    return;
  }

  const baseBet = state.visibleCommunity === 0 ? BIG_BLIND : BIG_BLIND + state.visibleCommunity * 10;
  const bet = Math.min(state.dealerStack, baseBet + Math.floor(Math.random() * 4) * 10);

  state.dealerStack -= bet;
  state.pot += bet;
  state.toCall = bet;

  els.dealerAction.textContent = bet >= state.dealerStack ? "All In" : `Bet ${formatNumber(bet)}`;
  els.dealerAction.className = bet >= 60 ? "red" : "green";

  setMessage(`Dealer apostou <strong>${formatNumber(bet)}</strong>. Pague, aumente ou desista.`);
}

function checkOrCall(auto = false) {
  if (!state.roundActive) return;
  stopTimer();

  if (state.toCall > 0) {
    const paid = Math.min(state.balance, state.toCall);
    state.balance -= paid;
    state.pot += paid;
    addHistory(`${auto ? "Tempo esgotado: " : ""}Você pagou ${formatNumber(paid)}.`);
    state.toCall = 0;
    setMessage(`Você pagou <strong>${formatNumber(paid)}</strong>.`);
  } else {
    addHistory(`${auto ? "Tempo esgotado: " : ""}Você deu check.`);
    setMessage("Você deu <strong>Check</strong>.");
  }

  advanceStreet();
}

function raiseAction() {
  if (!state.roundActive) return;

  const raise = validateRaise();
  if (raise === null) return;

  stopTimer();

  const totalHeroPayment = state.toCall + raise;
  state.balance -= totalHeroPayment;
  state.pot += totalHeroPayment;

  const dealerCall = Math.min(state.dealerStack, raise);
  state.dealerStack -= dealerCall;
  state.pot += dealerCall;

  addHistory(`Você aumentou ${formatNumber(raise)}. Dealer pagou ${formatNumber(dealerCall)}.`);
  els.dealerAction.textContent = `Call ${formatNumber(dealerCall)}`;
  els.dealerAction.className = "green";

  state.toCall = 0;

  setMessage(`Você aumentou <strong>${formatNumber(raise)}</strong> e o dealer pagou <strong>${formatNumber(dealerCall)}</strong>.`);
  advanceStreet();
}

function allInAction() {
  if (!state.roundActive || state.balance <= 0) return;

  stopTimer();

  const heroAllIn = state.balance;
  state.balance = 0;
  state.pot += heroAllIn;

  const dealerCall = Math.min(state.dealerStack, heroAllIn);
  state.dealerStack -= dealerCall;
  state.pot += dealerCall;

  state.toCall = 0;

  addHistory(`Você foi All In com ${formatNumber(heroAllIn)}. Dealer pagou ${formatNumber(dealerCall)}.`);
  els.dealerAction.textContent = "Call All In";
  els.dealerAction.className = "red";

  state.visibleCommunity = 5;
  state.phase = "Showdown";

  setMessage("All In! Todas as cartas foram abertas. Vamos ao showdown.");
  showdown();
}

function fold(auto = false) {
  if (!state.roundActive) return;

  stopTimer();

  state.roundActive = false;
  state.phase = "Finalizado";
  state.toCall = 0;

  const text = auto ? "Tempo esgotado. Você deu fold automaticamente." : "Você desistiu da mão.";
  setMessage(`${text} O pote ficou com o dealer.`);
  addHistory(`${auto ? "Auto-fold" : "Fold"}: pote de ${formatNumber(state.pot)} perdido.`);

  state.dealerStack += state.pot;
  state.pot = 0;
  state.lastPlayerHandName = "";

  render();
}

function advanceStreet() {
  if (!state.roundActive) return;

  if (state.visibleCommunity === 0) {
    state.visibleCommunity = 3;
    state.phase = "Flop";
    updateHeroPartialHand();
    dealerOpenAction();
  } else if (state.visibleCommunity === 3) {
    state.visibleCommunity = 4;
    state.phase = "Turn";
    updateHeroPartialHand();
    dealerOpenAction();
  } else if (state.visibleCommunity === 4) {
    state.visibleCommunity = 5;
    state.phase = "River";
    updateHeroPartialHand();
    dealerOpenAction();
  } else {
    showdown();
    return;
  }

  render();
  startTimer();
}

function updateHeroPartialHand() {
  const visibleBoard = state.community.slice(0, state.visibleCommunity);

  if (visibleBoard.length < 3) {
    state.lastPlayerHandName = "";
    return;
  }

  const evalResult = evaluateBestPartialOmaha(state.player, visibleBoard);
  state.lastPlayerHandName = evalResult.name;
}

function showdown() {
  if (!state.roundActive && state.phase !== "Showdown") return;

  stopTimer();

  state.visibleCommunity = 5;
  state.phase = "Showdown";
  state.roundActive = false;

  const playerEval = evaluateOmahaFiveCardHand(state.player, state.community);
  const dealerEval = evaluateOmahaFiveCardHand(state.dealer, state.community);
  const comparison = compareHands(playerEval, dealerEval);

  state.lastPlayerHandName = playerEval.name;

  if (comparison > 0) {
    state.balance += state.pot;
    state.wins += 1;
    setMessage(`
      Você venceu o pote de <strong>${formatNumber(state.pot)}</strong>!<br>
      Sua mão: <strong>${playerEval.name}</strong><br>
      Dealer: <strong>${dealerEval.name}</strong>
    `);
    addHistory(`Vitória: ${playerEval.name} venceu ${dealerEval.name}. +${formatNumber(state.pot)}`);
  } else if (comparison < 0) {
    state.dealerStack += state.pot;
    setMessage(`
      Dealer venceu o pote de <strong>${formatNumber(state.pot)}</strong>.<br>
      Sua mão: <strong>${playerEval.name}</strong><br>
      Dealer: <strong>${dealerEval.name}</strong>
    `);
    addHistory(`Derrota: ${playerEval.name} perdeu para ${dealerEval.name}.`);
  } else {
    const half = Math.floor(state.pot / 2);
    state.balance += half;
    state.dealerStack += state.pot - half;
    setMessage(`
      Empate. O pote foi dividido.<br>
      Sua mão: <strong>${playerEval.name}</strong><br>
      Dealer: <strong>${dealerEval.name}</strong>
    `);
    addHistory(`Empate: ${playerEval.name} x ${dealerEval.name}.`);
  }

  state.pot = 0;
  state.toCall = 0;
  els.dealerAction.textContent = "Showdown";
  els.dealerAction.className = "blue";

  render();
}

function resetGame() {
  stopTimer();

  state.deck = [];
  state.player = [];
  state.dealer = [];
  state.community = [];
  state.visibleCommunity = 0;
  state.balance = STARTING_STACK;
  state.dealerStack = DEALER_STARTING_STACK;
  state.pot = 0;
  state.phase = "Pré-jogo";
  state.wins = 0;
  state.roundActive = false;
  state.toCall = 0;
  state.lastPlayerHandName = "";

  els.history.innerHTML = "";
  els.dealerAction.textContent = "Dealer";
  els.dealerAction.className = "red";

  setMessage('Jogo resetado. Defina seu raise e clique em <strong>Nova mão</strong>.');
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
    return { name: "Aguardando board", rank: -1, tiebreakers: [] };
  }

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

  return best || { name: "Aguardando board", rank: -1, tiebreakers: [] };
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
  for (const value of values) counts[value] = (counts[value] || 0) + 1;

  const groups = Object.entries(counts)
    .map(([value, count]) => ({ value: Number(value), count }))
    .sort((a, b) => b.count - a.count || b.value - a.value);

  if (isStraight && isFlush && straightHigh === 14) return makeResult(9, [14]);
  if (isStraight && isFlush) return makeResult(8, [straightHigh]);

  if (groups[0].count === 4) {
    const quad = groups[0].value;
    const kicker = groups.find(group => group.value !== quad).value;
    return makeResult(7, [quad, kicker]);
  }

  if (groups[0].count === 3 && groups[1].count === 2) {
    return makeResult(6, [groups[0].value, groups[1].value]);
  }

  if (isFlush) return makeResult(5, values);
  if (isStraight) return makeResult(4, [straightHigh]);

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
  return { rank, name: handNames[rank], tiebreakers };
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
els.checkCallBtn.addEventListener("click", () => checkOrCall(false));
els.raiseBtn.addEventListener("click", raiseAction);
els.allInBtn.addEventListener("click", allInAction);
els.foldBtn.addEventListener("click", () => fold(false));
els.showdownBtn.addEventListener("click", showdown);
els.resetBtn.addEventListener("click", resetGame);

render();
