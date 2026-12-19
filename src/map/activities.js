import "./activities.css";

export function mountActivities(root, id) {
  if (id === "eaglets--v6") return boardTour(root);
  const start = { touchline: matchDay, tellstrip: codeReview, cyber19: defense, ecc: coverPuzzle }[id];
  if (!start) return;
  const box = document.createElement("section");
  box.className = "activity";
  root.querySelector(".content > .lede").after(box);
  start(box);
}

// Keep the controls in the same place as the score changes.
function matchDay(box) {
  const fixtures = [
    ["Away · League leaders", 14, 48],
    ["Home · Mid-table visitors", 38, 26],
    ["Home · Bottom of the table", 64, 12],
  ];
  box.innerHTML = `<b>Five minutes left</b>
    <small>Mini game · simplified odds</small>
    <div class="pitch" aria-hidden="true"><i></i><strong></strong></div>
    <div role="status"></div><div class="plays"><button>Hold the draw</button><button>Go for it</button></div>
    <small>Each match starts level in the 85th minute. The board wants five points from three games.</small>`;
  const score = box.querySelector("strong");
  const status = box.querySelector('[role="status"]');
  const [hold, push] = box.querySelectorAll("button");
  let results = [];
  function draw() {
    const points = results.reduce((sum, p) => sum + p, 0);
    const done = results.length === fixtures.length;
    const log = results.map(p => ["L", "D", "", "W"][p]).join(" · ");
    score.textContent = done ? log : "85′   1 – 1";
    hold.textContent = done ? "Play again" : "Hold the draw";
    push.hidden = done;
    if (done) {
      status.textContent = `${points} points. ${points >= 5 ? "The board backs you for another season." : "The board wants a word."}`;
      return;
    }
    const [opponent, win, loss] = fixtures[results.length];
    status.innerHTML = `<b>${opponent}</b><br>${log ? log + " · " : ""}${points} / 5 points<br>Hold for a point or push for three.<br>${win}% win · ${100-win-loss}% draw · ${loss}% loss if you push.`;
  }
  hold.onclick = () => { if (push.hidden) results = []; else results.push(1); draw(); };
  push.onclick = () => {
    const [, win, loss] = fixtures[results.length];
    const roll = Math.random() * 100;
    results.push(roll < win ? 3 : roll < win + loss ? 0 : 1);
    draw();
    if (push.hidden) hold.focus({ preventScroll: true });
  };
  draw();
}

function codeReview(box) {
  challenge(box, "Would you change this?", "Pick how tellstrip handles each Python snippet.", [
    ["# Initialize the counter\ncounter = 0", ["Remove comment", "Leave alone"], 0, "TS102 · The comment just repeats the assignment. The fix keeps counter = 0."],
    ["try:\n    return load_config()\nexcept Exception:\n    return None", ["Delete handler", "Flag for review"], 1, "TS301 · The caller may rely on None. A reviewer needs to check before changing that behavior."],
    ["# The device ignores its first read\n# while waking up.\nread_device()\nreturn read_device()", ["Keep the reason", "Remove comment"], 0, "The comment explains a timing issue you can’t see from the function name."],
  ], true);
}

function defense(box) {
  challenge(box, "Three rounds on defense", "Fictional practice scenarios. Try for a clean sweep.", [
    ["Round 1 · An unfamiliar account has admin rights. What do you check first?", ["Approved user list", "Account creation date"], 0, "Compare the account with the approved list before changing anyone’s access."],
    ["Round 2 · A required service stopped after an update. Which evidence helps most?", ["Password policy", "Service event log"], 1, "The service log records startup errors and when they occurred."],
    ["State · Your audit now passes. What else would you test before handing the machine back?", ["Run only the audit again", "Try the required workflows"], 1, "A passing audit can still leave a user unable to do their job."],
  ]);
}

function challenge(box, title, intro, rounds, code = false) {
  box.innerHTML = `<b>${title}</b><small>${intro}</small><div class="ticks" aria-hidden="true"><i></i><i></i><i></i></div>
    <div role="status"></div><div class="plays"><button></button><button></button></div>`;
  const buttons = [...box.querySelectorAll("button")];
  const ticks = box.querySelectorAll("i");
  const status = box.querySelector('[role="status"]');
  let index = 0, score = 0;
  function show() {
    const [prompt, labels, answer, note] = rounds[index];
    status.innerHTML = `<small>${index + 1} / ${rounds.length}</small>${code ? "<pre></pre>" : "<div></div>"}`;
    status.lastElementChild.textContent = prompt;
    buttons.forEach((button, i) => {
      button.hidden = false;
      button.textContent = labels[i];
      button.onclick = () => {
        const correct = i === answer;
        if (correct) score++;
        ticks[index].className = correct ? "hit" : "miss";
        const last = ++index === rounds.length;
        status.textContent = `${correct ? "Correct." : "Try “" + labels[answer] + "”."} ${note}  ${score}/${index} correct.${last && score === rounds.length ? " Clean sweep!" : ""}`;
        buttons[1].hidden = true;
        buttons[0].textContent = last ? "Play again" : "Next round →";
        buttons[0].onclick = () => {
          if (last) { index = score = 0; ticks.forEach(t => t.className = ""); }
          show();
        };
        buttons[0].focus({ preventScroll: true });
      };
    });
  }
  show();
}

// The three fragments of the cover turn independently.
function coverPuzzle(box) {
  const labels = ["EC POINT ORDER", "AND SHOR’S", "ALGORITHM"];
  const radii = [106, 76, 46];
  const turns = [1, 3, 2];
  box.innerHTML = `<b>Line up the cover</b><small>Turn each ring until its gold dot meets the mark at the top.</small>
    <svg viewBox="0 0 260 260" aria-hidden="true">
      <path d="M124 5h12l-6 9Z" fill="#f3c56c"/>
      ${radii.map((r,i) => `<g>
        <circle cx="130" cy="130" r="${r}" fill="none" stroke="#364153" stroke-width="1.5"/>
        <path id="arc-${i}" fill="none" d="M${130-r+16} 130a${r-16} ${r-16} 0 0 1 ${2*(r-16)} 0"/>
        <text fill="currentColor" font-size="${12-i}" letter-spacing="${2-i*.8}"><textPath href="#arc-${i}" startOffset="50%" text-anchor="middle">${labels[i]}</textPath></text>
        <circle cx="130" cy="${130-r}" r="5" fill="#f3c56c"/>
        <circle cx="130" cy="${130+r}" r="2" fill="currentColor"/>
      </g>`).join("")}
      <path fill="currentColor" d="M130 109q0 21 21 21-21 0-21 21 0-21-21-21 21 0 21-21"/>
    </svg>
    <div class="plays"><button>Outer</button><button>Middle</button><button>Inner</button></div>
    <small role="status"></small><button hidden>Shuffle</button>`;
  const rings = box.querySelectorAll("g");
  const buttons = box.querySelectorAll(".plays button");
  const reset = box.lastElementChild;
  function update() {
    const aligned = turns.filter(t => t % 4 === 0).length;
    rings.forEach((g,i) => {
      g.style.transform = `rotate(${turns[i]*90}deg)`;
      buttons[i].setAttribute("aria-label", `Turn ${buttons[i].textContent} ring, dot at ${[12,3,6,9][turns[i]%4]} o’clock`);
    });
    reset.hidden = aligned !== 3;
    box.querySelector('[role="status"]').textContent = reset.hidden ? `${aligned} / 3 rings aligned` : "Cover complete in " + moves + " turns.";
  }
  let moves = 0;
  buttons.forEach((button,i) => button.onclick = () => { turns[i]++; moves++; update(); });
  reset.onclick = () => {
    turns.forEach((_,i) => turns[i] = 1 + Math.floor(Math.random()*3));
    moves = 0;
    update();
    buttons[0].focus();
  };
  update();
}

function boardTour(root) {
  const image = root.querySelector('img[src$="v62-board-top.jpg"]');
  if (!image) return;
  const parts = [
    [29, 73, "Pico 2", "The green board runs the program. Its USB port sits at the edge so you can reach it with the robot assembled."],
    [50, 7, "Ultrasonic sensor", "The front socket sits between the two line sensor sockets. The sensor faces ahead to measure distance."],
    [71, 49, "Motor driver", "The rectangular outline marks where the driver board plugs in. It controls the two motors."],
    [54, 74, "Battery input", "The battery pack plugs in here. The adjacent socket is for the power switch."],
  ];
  const diagram = document.createElement("div");
  diagram.className = "board-tour";
  const note = document.createElement("div");
  note.className = "board-note";
  note.setAttribute("role", "status");
  image.replaceWith(diagram, note);
  diagram.append(image);
  parts.forEach(([x,y,label,detail],i) => {
    const pin = document.createElement("button");
    pin.style.left = x + "%";
    pin.style.top = y + "%";
    pin.textContent = i + 1;
    pin.setAttribute("aria-label", `${i+1}. ${label}`);
    pin.onclick = () => {
      diagram.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === pin)));
      note.innerHTML = `<b>${i+1} / 4 · ${label}</b><br>${detail}`;
    };
    diagram.append(pin);
    if (!i) pin.click();
  });
}
