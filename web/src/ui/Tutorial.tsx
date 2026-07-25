/**
 * First-run interface briefing. Shown once, recallable forever from the topbar
 * so nobody is stuck wondering what a panel is for.
 */
export function Tutorial({ onClose }: { onClose: () => void }) {
  return (
    <div className="tutorial-backdrop" onClick={onClose} role="presentation">
      <div className="tutorial-card" onClick={(e) => e.stopPropagation()}>
        <h2>YOUR WORKSTATION</h2>
        <p className="dim" style={{ margin: 0, fontSize: 13, lineHeight: 1.75 }}>
          You are working from a dead substation on a stolen uplink. Four things on this screen
          matter, and one key opens everything else.
        </p>

        <div className="tutorial-grid">
          <div className="tutorial-item">
            <div className="label">⚒ toolkit — press <span className="kbd">T</span></div>
            <p>
              Your instruments: decoder, cipher breakers, hash calculator, frequency analyser,
              modular-arithmetic calculator. Every tab explains what it does and when to use it.
              <strong> You are expected to use this constantly.</strong> The puzzles assume it.
            </p>
          </div>

          <div className="tutorial-item">
            <div className="label">◈ trace meter</div>
            <p>
              How close NEXUS is to finding this terminal. Wrong answers add to it, hints cost it,
              and some missions bleed it on a timer. At 100% the uplink burns and you restart the
              mission. It also drives the colour of everything you can see.
            </p>
          </div>

          <div className="tutorial-item">
            <div className="label">▣ console</div>
            <p>
              The running log. Objectives, results of your actions, and anything the mission wants
              you to notice appear here. When you are lost, read the last three lines.
            </p>
          </div>

          <div className="tutorial-item">
            <div className="label">◉ nexus panel</div>
            <p>
              The AI talks here. It taunts, it argues, and it occasionally tells you something
              true. It has never once lied to you — which is worth remembering later.
            </p>
          </div>

          <div className="tutorial-item">
            <div className="label">✦ intel</div>
            <p>
              Hints. Each one costs trace to unseal and lowers your score. They are there to stop
              you getting stuck, not to be avoided out of pride.
            </p>
          </div>

          <div className="tutorial-item">
            <div className="label">▸ what is clickable</div>
            <p>
              Anything with a <span className="press-cue">press</span> tag, a dashed glowing
              border, or a green outline on hover. If a surface lights up when your pointer
              crosses it, it is interactive.
            </p>
          </div>
        </div>

        <div className="action-prompt">
          <span className="icon">▸</span>
          <span>
            Stuck on a mission? Open the <strong>toolkit</strong> and run the{' '}
            <strong>analysis</strong> tab on whatever text you were given. It tells you what kind
            of cipher you are looking at before you guess.
          </span>
        </div>

        <button className="btn primary" type="button" onClick={onClose} autoFocus>
          understood — jack in
        </button>
      </div>
    </div>
  )
}
