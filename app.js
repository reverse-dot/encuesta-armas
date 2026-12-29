"use strict";
{
  const VARIANTS = ["A", "B", "C", "D", "E"];
  const NO_PREFERENCE = "none";
  const QUESTIONS = [
    { id: "mandoble-lobby", weapon: "Espada grande", scene: "En el menú", title: "¿Qué espada prefieres en el menú del juego?" },
    { id: "mandoble-pelea", weapon: "Espada grande", scene: "En pelea", title: "¿Y cuál prefieres en plena pelea?" },
    { id: "martillo-lobby", weapon: "Martillo", scene: "En el menú", title: "¿Qué martillo prefieres en el menú del juego?" },
    { id: "martillo-pelea", weapon: "Martillo", scene: "En pelea", title: "¿Y qué martillo prefieres en plena pelea?" },
  ];
  // Each view has a close-up for its panel, a full picture for the viewer, and a looping clip.
  const VIEWS = ["1", "2", "3"];
  const VIEW_NAMES = { "En el menú": ["Vista 1", "Vista 2", "Vista 3"], "En pelea": ["Golpe final", "Golpe 1", "Golpe 2"] };
  const viewName = (question, name) => VIEW_NAMES[question.scene][name - 1];
  const MODES = { still: "Imagen", motion: "Animación" };
  // Where the weapon is when a clip is cropped by its square panel (default: the middle).
  const CLIP_FOCUS = { "mandoble-lobby": { 2: "25%", 3: "85%" } };
  // Keys must match REASONS in backend/Code.gs.
  const REASONS = {
    busy: "Demasiado recargadas",
    plain: "Les falta detalle",
    colors: "No me gustan los colores",
    shape: "No me gusta la forma",
    unreadable: "No se distinguen bien en pelea",
    style: "No va con el estilo del juego",
  };
  // The eclipse effect of the clips. Keys must match EFFECTS in backend/Code.gs.
  const EFFECTS = { love: "Me encanta", fine: "Está bien", much: "Es demasiado", bad: "No me gusta" };
  const REVIEW = QUESTIONS.length;
  const STORE = "astralis-weapon-survey-v2";
  const $ = (id) => document.getElementById(id);
  const main = $("main");

  const shuffle = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

  // Storage may be blocked (private mode); the survey still works without it.
  const load = () => {
    try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; }
  };
  const save = () => {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* not persisted */ }
  };

  // `order` is random per person so no variant benefits from its position.
  // step: -1 intro, 0..3 questions, 4 review.
  const state = {
    id: newId(), order: shuffle(VARIANTS), name: "", answers: {}, dislikesAll: false, reasons: [], effect: "", comment: "", step: -1, sent: false,
    ...load(),
  };
  if (!state.name && !state.sent) state.step = -1;
  let current = state.order[0];
  let view = "1";
  let mode = "still";
  const seen = {}; // question id -> Set of variants already looked at

  const src = (question, variant, kind) => `assets/img/${question.id}/${variant}-${kind}.webp`;
  const clipSrc = (question, variant, name) => `assets/img/${question.id}/${variant}-clip${name}.mp4`;
  // Letters name the position on screen, not the variant: "Opción A" differs per person.
  const LETTERS = ["A", "B", "C", "D", "E"];
  const letterOf = (variant) => LETTERS[state.order.indexOf(variant)];
  const answerLabel = (answer) => (answer === NO_PREFERENCE ? "Me da igual" : `Opción ${letterOf(answer)}`);
  const firstPending = () => {
    const index = QUESTIONS.findIndex((q) => !state.answers[q.id]);
    return index < 0 ? REVIEW : index;
  };

  function go(step) {
    state.step = step;
    save();
    render();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }

  function render() {
    const { step, sent } = state;
    const solo = sent || step < 0;
    document.querySelector(".body").classList.toggle("solo", solo);
    $("steps").hidden = solo;
    main.className = solo ? "intro" : "";
    $("progress-text").textContent = solo ? "" : step === REVIEW ? "Último paso" : `Pregunta ${step + 1} de ${REVIEW}`;
    $("progress-bar").style.transform = `scaleX(${sent ? 1 : Math.max(step, 0) / (REVIEW + 1)})`;
    if (!solo) renderSteps();
    if (sent) renderThanks();
    else if (step < 0) renderIntro();
    else if (step === REVIEW) renderReview();
    else renderQuestion(QUESTIONS[step]);
  }

  function renderSteps() {
    const limit = firstPending();
    const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    // Slot: step number until answered, then the chosen thumbnail with a check.
    const stepButton = (i, name, note, image = "") => {
      const isCurrent = i === state.step;
      const done = i < REVIEW && Boolean(state.answers[QUESTIONS[i].id]);
      return `<button type="button" data-step="${i}" class="${done ? "done" : ""}" ${isCurrent ? 'aria-current="step"' : ""} ${i > limit ? "disabled" : ""}>
        <span class="slot">${image || (done ? "" : i + 1)}${done ? check : ""}</span><span>${name}<small>${note || (isCurrent ? "Estás aquí" : "Pendiente")}</small></span></button>`;
    };
    let weapon = "";
    $("steps").innerHTML = QUESTIONS.map((q, i) => {
      const heading = q.weapon === weapon ? "" : `<h3>${(weapon = q.weapon)}</h3>`;
      const answer = state.answers[q.id];
      const image = answer && answer !== NO_PREFERENCE ? `<img src="${src(q, answer, "thumb")}" alt="">` : "";
      return heading + stepButton(i, q.scene, answer && answerLabel(answer), image);
    }).join("") + `<h3>Final</h3>${stepButton(REVIEW, "Revisar y enviar")}`;
    $("steps").querySelectorAll("button").forEach((b) => { b.onclick = () => go(Number(b.dataset.step)); });
  }

  const introArt = '<div class="intro-art"><img src="assets/img/intro.webp" alt="Caballero de armadura oscura frente a un eclipse"></div>';

  function renderIntro() {
    main.innerHTML = `${introArt}<div class="intro-copy">
      <h1>Elige las armas de nuestro próximo juego</h1>
      <p>Verás una espada grande (mandoble) y un martillo, en imagen y en movimiento. El diseño es siempre el mismo, solo cambia cuánto detalle tiene. Compara las cinco opciones y quédate con la que más te guste.</p>
      ${window.SURVEY_ENDPOINT ? "" : '<p class="notice">La encuesta todavía no está abierta: puedes verla, pero aún no se pueden enviar respuestas.</p>'}
      <form id="intro-form" novalidate>
        <label for="name">¿Cómo te llamas?</label>
        <div><input id="name" type="text" maxlength="40" autocomplete="nickname" placeholder="Tu nombre o apodo" aria-describedby="name-error">
        <button id="start" class="primary" type="submit">Empezar</button></div>
        <p id="name-error" class="error" role="alert"></p>
      </form>
      <small>Son 4 preguntas y toma unos minutos. Tu nombre solo lo verá nuestro equipo.</small></div>`;
    $("name").value = state.name;
    $("name").oninput = () => { $("name-error").textContent = ""; };
    $("intro-form").onsubmit = (event) => {
      event.preventDefault();
      const name = $("name").value.trim();
      if (!name) {
        $("name-error").textContent = "Escribe tu nombre o apodo para empezar.";
        $("name").focus();
        return;
      }
      state.name = name;
      go(firstPending());
    };
  }

  function renderQuestion(question) {
    const answer = state.answers[question.id];
    current = answer && answer !== NO_PREFERENCE ? answer : state.order[0];
    // Every variant stays stacked in each panel, so switching is instant and differences pop.
    const panels = VIEWS.map((name) => `<button class="panel" type="button" data-view="${name}" aria-label="Ampliar ${viewName(question, name).toLowerCase()}">
      ${state.order.map((v) => `<img data-variant="${v}" src="${src(question, v, `close${name}`)}" alt="">`).join("")}
      <span>${name === "1" ? "Toca para ampliar" : viewName(question, name)}</span></button>`).join("");
    main.innerHTML = `<section class="question" data-question="${question.id}">
      <div class="question-head"><div><h2>${question.title}</h2>${question === QUESTIONS[0] ? "<ol><li>Toca cada opción para compararla</li><li>Mírala también en Animación</li><li>Confirma tu favorita</li></ol>" : ""}</div>
        <div id="modes" class="segmented" role="group" aria-label="Ver como">${modeButtons()}</div></div>
      <div class="stage">${panels}</div>
      <div class="dock">
        <div class="options" role="group" aria-label="Opciones">${state.order.map((v, i) => `<button class="option" type="button" data-variant="${v}"><img src="${src(question, v, "thumb")}" alt=""><b>Opción ${LETTERS[i]}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`).join("")}</div>
        <div class="actions"><p id="seen-count" role="status"></p><button id="choose" class="primary" type="button"></button>
        <button id="skip" class="ghost" type="button" aria-pressed="${answer === NO_PREFERENCE}">Me da igual</button></div>
      </div></section>`;
    main.querySelectorAll(".option").forEach((b) => { b.onclick = () => show(b.dataset.variant); });
    main.querySelectorAll(".panel").forEach((b) => { b.onclick = () => openViewer(b.dataset.view); });
    $("modes").onclick = (event) => pickMode(event, "modes");
    $("choose").onclick = () => answerWith(question, current);
    $("skip").onclick = () => answerWith(question, NO_PREFERENCE);
    show(current);
  }

  const modeButtons = () => Object.entries(MODES).map(([value, text]) => `<button type="button" data-value="${value}" aria-pressed="${value === mode}">${text}</button>`).join("");

  function pickMode(event, group) {
    const value = event.target.closest("button")?.dataset.value;
    if (!value) return;
    mode = value;
    $("modes").innerHTML = modeButtons();
    if (viewer.open) renderViewer();
    playClips();
    refocus(group, value);
  }

  // Shown only once it plays: until then, or if the browser blocks it, the picture stays.
  function newClip() {
    const clip = document.createElement("video");
    Object.assign(clip, { muted: true, loop: true, playsInline: true, disablePictureInPicture: true });
    clip.setAttribute("aria-hidden", "true");
    clip.onplaying = () => {
      clip.classList.add("ready");
      clip.parentElement.classList.remove("loading");
    };
    return clip;
  }
  const play = (clip) => {
    clip.parentElement.classList.toggle("loading", !clip.classList.contains("ready"));
    clip.play().catch((error) => {
      if (error.name === "AbortError") return; // paused or replaced before it started
      clip.parentElement.classList.remove("loading");
      console.warn("Clip did not play", error);
    });
  };

  // Clips load the first time their option is looked at in motion.
  function playClips() {
    const question = QUESTIONS[state.step];
    main.querySelectorAll(".panel").forEach((panel) => {
      const name = panel.dataset.view;
      const active = mode === "motion" && !viewer.open;
      const before = panel.querySelector("video.on");
      let clip = panel.querySelector(`video[data-variant="${current}"]`);
      if (active && !clip) {
        clip = newClip();
        clip.dataset.variant = current;
        clip.src = clipSrc(question, current, name);
        clip.style.objectPosition = `${CLIP_FOCUS[question.id]?.[name] ?? "50%"} 20%`;
        panel.querySelector("img:last-of-type").after(clip);
      }
      // The new option goes on from the same moment, so only the weapon changes.
      if (active && before && before !== clip) clip.currentTime = before.currentTime;
      if (!active) panel.classList.remove("loading");
      panel.querySelectorAll("video").forEach((other) => {
        const on = mode === "motion" && other === clip;
        other.classList.toggle("on", on);
        if (on && active) play(other);
        else other.pause();
      });
    });
  }

  function show(variant) {
    current = variant;
    main.querySelectorAll(".panel img").forEach((img) => img.classList.toggle("on", img.dataset.variant === variant));
    const visited = (seen[QUESTIONS[state.step].id] ??= new Set()).add(variant);
    main.querySelectorAll(".option").forEach((b) => {
      const wasSeen = visited.has(b.dataset.variant);
      b.setAttribute("aria-pressed", b.dataset.variant === variant);
      b.classList.toggle("seen", wasSeen);
      b.setAttribute("aria-label", `Ver opción ${letterOf(b.dataset.variant)}${wasSeen ? ", ya vista" : ""}`);
    });
    // Scroll only the strip: scrollIntoView could also move the page.
    const strip = main.querySelector(".options");
    const picked = strip.querySelector("[aria-pressed=true]");
    strip.scrollLeft = picked.offsetLeft - (strip.clientWidth - picked.offsetWidth) / 2;
    const left = VARIANTS.length - visited.size;
    $("seen-count").textContent = left ? `Te ${left === 1 ? "falta 1 opción" : `faltan ${left} opciones`} por ver` : "Ya viste las cinco";
    $("choose").textContent = `Confirmar opción ${letterOf(variant)}`;
    playClips();
  }

  function answerWith(question, value) {
    state.answers[question.id] = value;
    // Going back to change one answer returns to the review, not through every question again.
    go(firstPending());
  }

  function renderReview() {
    const effectQuestion = QUESTIONS[1];
    const chosen = state.answers[effectQuestion.id];
    const effectVariant = chosen === NO_PREFERENCE ? state.order[0] : chosen;
    main.innerHTML = `<section class="review"><div class="review-head"><h2>Revisa tu elección</h2>
      <p>Respondes como <b id="who"></b> <button id="rename" class="link" type="button">Cambiar</button></p></div>
      <div class="picks">${QUESTIONS.map((q, i) => {
        const answer = state.answers[q.id];
        const image = answer === NO_PREFERENCE ? '<div class="none">Sin preferencia</div>' : `<img src="${src(q, answer, "thumb")}" alt="">`;
        return `<button class="pick" type="button" data-step="${i}" aria-label="Cambiar ${q.weapon}, ${q.scene}">${image}<div><b>${q.weapon}, ${q.scene.toLowerCase()}</b><em>${answerLabel(answer)}</em></div></button>`;
      }).join("")}</div>
      <fieldset id="effect"><legend>¿Qué te parece el efecto de eclipse de las animaciones?</legend>
        <div class="effect-clip"><img src="${src(effectQuestion, effectVariant, "full1")}" alt=""></div>
        <div class="chips">${Object.entries(EFFECTS).map(([key, text]) => `<label class="chip"><input type="radio" name="effect" value="${key}"><span>${text}</span></label>`).join("")}</div></fieldset>
      <div class="dislike"><label class="check" for="dislikes-all"><input id="dislikes-all" type="checkbox"><span>Ninguna me gustó del todo<small>Márcalo aunque hayas elegido una. Nos ayuda a mejorar el diseño.</small></span></label>
        <fieldset id="reasons" hidden><legend>¿Por qué? Marca todas las que quieras</legend>${Object.entries(REASONS).map(([key, text]) => `<label class="chip"><input type="checkbox" value="${key}"><span>${text}</span></label>`).join("")}</fieldset></div>
      <label for="comment"><span id="comment-label"></span><textarea id="comment" maxlength="1000"></textarea></label>
      <div class="send"><button id="send" class="primary" type="button">Enviar respuestas</button><p id="send-status" role="status"></p></div></section>`;
    $("who").textContent = state.name;
    $("rename").onclick = () => go(-1);
    const effectClip = newClip();
    effectClip.className = "on";
    effectClip.src = clipSrc(effectQuestion, effectVariant, "1");
    main.querySelector(".effect-clip").append(effectClip);
    play(effectClip);
    $("effect").querySelectorAll("input").forEach((option) => {
      option.checked = option.value === state.effect;
      option.onchange = () => { state.effect = option.value; save(); $("send-status").textContent = ""; };
    });
    const syncDislike = () => {
      $("reasons").hidden = !state.dislikesAll;
      $("comment-label").textContent = state.dislikesAll ? "¿Qué cambiarías?" : "¿Quieres contarnos algo más? (opcional)";
    };
    $("dislikes-all").checked = state.dislikesAll;
    $("dislikes-all").onchange = (event) => { state.dislikesAll = event.target.checked; save(); syncDislike(); };
    $("reasons").querySelectorAll("input").forEach((box) => {
      box.checked = state.reasons.includes(box.value);
      box.onchange = () => {
        state.reasons = [...$("reasons").querySelectorAll("input:checked")].map((b) => b.value);
        save();
      };
    });
    syncDislike();
    $("comment").value = state.comment;
    $("comment").oninput = (event) => { state.comment = event.target.value; save(); };
    main.querySelectorAll(".pick").forEach((b) => { b.onclick = () => go(Number(b.dataset.step)); });
    $("send").onclick = send;
  }

  async function send() {
    const button = $("send");
    const status = $("send-status");
    const fail = (message, label = "Reintentar") => {
      status.className = "error";
      status.textContent = message;
      button.disabled = false;
      button.textContent = label;
    };
    if (!state.effect) {
      $("effect").scrollIntoView({ block: "center" });
      $("effect").querySelector("input").focus({ preventScroll: true });
      return fail("Falta decirnos qué te parece el efecto de eclipse.", "Enviar respuestas");
    }
    if (state.dislikesAll && !state.reasons.length && !state.comment.trim()) {
      return fail("Marca un motivo o escribe qué cambiarías.", "Enviar respuestas");
    }
    if (!window.SURVEY_ENDPOINT) return fail("La encuesta todavía no recibe respuestas. Vuelve a intentarlo más tarde.");
    button.disabled = true;
    button.textContent = "Enviando…";
    status.textContent = "";
    try {
      // A plain-text body avoids the CORS preflight, which Apps Script cannot answer.
      const response = await fetch(window.SURVEY_ENDPOINT, {
        method: "POST",
        body: JSON.stringify({
          id: state.id,
          name: state.name,
          answers: state.answers,
          effect: state.effect,
          dislikesAll: state.dislikesAll,
          reasons: state.dislikesAll ? state.reasons : [],
          comment: state.comment.trim(),
          order: state.order.join(""),
        }),
        signal: AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (!result.ok) throw new Error(result.error);
      state.sent = true;
      go(REVIEW);
    } catch (error) {
      console.error("Survey submit failed", error);
      fail("No pudimos enviar tus respuestas. Siguen guardadas aquí: revisa tu conexión y reintenta.");
    }
  }

  function renderThanks() {
    main.innerHTML = `${introArt}<div class="intro-copy"><h1 id="thanks"></h1>
      <p>Recibimos tus respuestas. Con ellas decidiremos cuánto detalle llevan las armas del juego.</p></div>`;
    $("thanks").textContent = state.name ? `¡Gracias, ${state.name}!` : "¡Gracias por tu ayuda!";
  }

  // Enlarged viewer: full-body shots, tap to zoom, drag or move to pan.
  const viewer = $("viewer");
  const stage = $("viewer-stage");
  const image = $("viewer-image");
  const viewerClip = newClip();
  viewerClip.id = "viewer-clip";
  stage.append(viewerClip);

  function openViewer(name) {
    view = name;
    stage.classList.remove("zoomed");
    viewer.showModal();
    renderViewer();
    playClips();
  }

  function renderViewer() {
    const question = QUESTIONS[state.step];
    image.src = src(question, current, `full${view}`);
    const moving = mode === "motion";
    const clip = clipSrc(question, current, view);
    viewerClip.classList.toggle("on", moving);
    if (moving) {
      if (viewerClip.getAttribute("src") !== clip) {
        viewerClip.classList.remove("ready");
        viewerClip.src = clip;
      }
      play(viewerClip);
    } else {
      viewerClip.pause();
      stage.classList.remove("loading");
    }
    $("viewer-modes").innerHTML = modeButtons();
    image.alt = `Opción ${letterOf(current)}, ${viewName(question, view).toLowerCase()}`;
    const button = (value, on, text, label) => `<button type="button" data-value="${value}" aria-pressed="${on}" aria-label="${label}">${text}</button>`;
    $("viewer-views").innerHTML = VIEWS.map((name) => button(name, name === view, viewName(question, name), viewName(question, name))).join("");
    $("viewer-options").innerHTML = state.order.map((v, i) => button(v, v === current, `<span>Opción </span>${LETTERS[i]}`, `Opción ${LETTERS[i]}`)).join("");
  }

  const pan = (event) => {
    const box = stage.getBoundingClientRect();
    const percent = (value, size) => Math.min(Math.max(value / size, 0), 1) * 100;
    image.style.transformOrigin = viewerClip.style.transformOrigin = `${percent(event.clientX - box.left, box.width)}% ${percent(event.clientY - box.top, box.height)}%`;
  };
  const refocus = (group, value) => $(group).querySelector(`[data-value="${value}"]`).focus();
  $("viewer-modes").onclick = (event) => pickMode(event, "viewer-modes");
  $("viewer-views").onclick = (event) => {
    const value = event.target.closest("button")?.dataset.value;
    if (!value) return;
    view = value;
    renderViewer();
    refocus("viewer-views", value);
  };
  $("viewer-options").onclick = (event) => {
    const value = event.target.closest("button")?.dataset.value;
    if (!value) return;
    show(value);
    renderViewer();
    refocus("viewer-options", value);
  };
  $("viewer-close").onclick = () => viewer.close();
  viewer.onclose = () => { viewerClip.pause(); playClips(); };
  viewer.onclick = (event) => { if (event.target === viewer) viewer.close(); };
  stage.onclick = (event) => { pan(event); stage.classList.toggle("zoomed"); };
  stage.onpointermove = (event) => { if (stage.classList.contains("zoomed")) pan(event); };

  // Keys A-E switch options, in the question and in the viewer.
  document.addEventListener("keydown", (event) => {
    if (state.sent || state.step < 0 || state.step >= REVIEW || event.ctrlKey || event.metaKey || event.altKey) return;
    const variant = state.order[LETTERS.indexOf(event.key.toUpperCase())];
    if (!variant) return;
    show(variant);
    if (viewer.open) renderViewer();
  });

  render();
}
