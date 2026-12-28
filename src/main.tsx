import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ChevronRight,
  CircleHelp,
  Maximize,
  Minimize,
  Play,
  UsersRound,
  Monitor,
  X,
  Link2,
  Check,
  Heart,
  Radio,
  MessageCircle,
  House,
  CircleCheck,
  Zap,
  PawPrint,
  ExternalLink,
  Flag,
  Timer,
  Settings2,
  Pause,
  Download,
  Trophy,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { code, role, start, useRoom } from "./session";
import type { View, Role, Phase, Option } from "./types";
import { validCode } from "./types";
import { courses, type Course, type Action } from "./types";
import { downloadKit } from "./kit";
import "./style.css";

function Wordmark() {
  return (
    <svg
      className="wordmark"
      viewBox="0 0 532 108"
      role="img"
      aria-label="VERGE"
    >
      <g transform="translate(22 4) skewX(-12)" fill="currentColor">
        <path d="M0 0H31L54 67 78 0H109L69 100H36Z" />
        <path id="letter" d="M115 0H205V22H142V39H196V60H142V78H205V100H115Z" />
        <path
          fillRule="evenodd"
          d="M215 0H287L310 18V51L291 66L313 100H280L260 69H243V100H215ZM243 22V47H277L283 42V27L277 22Z"
        />
        <path d="M342 0H419V23H354L348 29V71L354 77H393V61H367V41H420V100H342L320 80V20Z" />
        <path d="M431 0H510V22H458V39H504V60H458V78H510V100H431Z" />
      </g>
      <path fill="var(--hot)" d="M16 4H0L14 68L25 40Z" />
    </svg>
  );
}

function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <div className="row">
        <h2>{title}</h2>
        <button className="icon" onClick={close} aria-label="閉じる">
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Header({ home = false }: { home?: boolean }) {
  const [help, show] = useState(false);
  const [full, expand] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const changed = () => expand(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  return (
    <header>
      <a href="/" className="brand">
        <img src="/mark.svg" width="34" alt="" />
        {home ? "若者防災協議会" : "VERGE"}
      </a>
      <div className="tools">
        {!home && role !== "solo" && <span className="code">{code}</span>}
        <button className="help" onClick={() => show(true)} aria-label="遊び方">
          <CircleHelp size={20} />
          <span>遊び方</span>
        </button>
        {document.fullscreenEnabled && (
          <button
            className="icon"
            aria-label={full ? "全画面を解除" : "全画面表示"}
            onClick={() =>
              full
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        )}
      </div>
      {help && (
        <Modal title="遊び方" close={() => show(false)}>
          <h3>01　ルームに集まる</h3>
          <p>
            進行役（GM）がルームを作り、参加者はペアごとに1台の端末でQRコードを読み取ります。ひとりでも体験できます。
          </p>
          <h3>02　防災クイズ</h3>
          <p>
            ペアで相談し、どちらかをタップして回答。締切までは変更できます。正解で1
            LP（ライフポイント）獲得です。
          </p>
          <h3>03　VERGEタイム</h3>
          <p>
            まずは心の中で選び、合図でお互いの考えを伝えます。正解や得点はありません。話したくない場合はパスできます。
          </p>
          <button className="action" onClick={() => show(false)}>
            閉じる
          </button>
        </Modal>
      )}
    </header>
  );
}

function Home() {
  const prefill = new URLSearchParams(location.search).get("join");
  const [joining, join] = useState(prefill !== null);
  const [input, change] = useState(prefill?.slice(0, 6) || "");
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const [setup, configure] = useState<"solo" | "gm">();
  const [course, setCourse] = useState<Course>("short");
  const [secret, setSecret] = useState("");
  const [pin, setPin] = useState("");
  async function launch(r: Role) {
    setBusy(true);
    fail("");
    try {
      await start(r, input, course, secret, pin);
    } catch (e) {
      fail(
        e instanceof TypeError
          ? "接続できません。通信環境をお確かめください。"
          : (e as Error).message,
      );
      setBusy(false);
    }
  }
  return (
    <div className="app home">
      <Header home />
      <main className="menu">
        <div className="eyebrow">
          <i />
          防災体験ゲーム
        </div>
        <h1>
          <Wordmark />
        </h1>
        <p className="tagline">その選択が、明日を変える。</p>
        <div className="actions">
          <button
            disabled={busy}
            className="action"
            onClick={() => {
              fail("");
              join(true);
            }}
          >
            <UsersRound />
            ルームに参加
            <ChevronRight />
          </button>
          <button
            disabled={busy}
            className="action dark"
            onClick={() => configure("gm")}
          >
            <Monitor />
            ルームを作成
            <ChevronRight />
          </button>
          <button
            disabled={busy}
            className="solo"
            onClick={() => configure("solo")}
          >
            <Play size={17} fill="currentColor" />
            ひとりで体験する
          </button>
          {!joining && !setup && error && <p role="alert">{error}</p>}
        </div>
      </main>
      <footer>
        <span>EVENT　/　1.0 RC</span>
        <span>
          © 若者防災協議会{" "}
          <a
            href="/licenses/VERGE-educational-content.txt"
            target="_blank"
            rel="noopener noreferrer"
          >
            ライセンス
          </a>
        </span>
      </footer>
      {setup && (
        <Modal
          title={setup === "gm" ? "ルームを作成" : "ひとりで体験する"}
          close={() => {
            configure(undefined);
            fail("");
            setSecret("");
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              launch(setup);
            }}
          >
            <div className="course">
              {(["short", "standard"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={course === c}
                  onClick={() => setCourse(c)}
                >
                  {courses[c]}
                  <small>
                    {c === "short"
                      ? "約12分 ・ 3問＋対話2題"
                      : "約30分 ・ 9問＋対話5題"}
                  </small>
                </button>
              ))}
            </div>
            <p>
              地震・津波を題材にしています。つらいときは、いつでも中断できます。
            </p>
            <label htmlFor="secret">運営キー（教材監修中）</label>
            <input
              type="password"
              id="secret"
              autoComplete="off"
              required
              value={secret}
              onChange={(e) => setSecret(e.target.value.trim())}
            />
            {error && <p role="alert">{error}</p>}
            <button className="action" disabled={busy}>
              {setup === "gm" ? "待機室を開く" : "体験を始める"}
              <ArrowRight />
            </button>
          </form>
        </Modal>
      )}
      {joining && (
        <Modal
          title="ルームに参加"
          close={() => {
            join(false);
            fail("");
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              launch("pair");
            }}
          >
            <label htmlFor="code">進行役の画面にある6文字のコード</label>
            <input
              id="code"
              placeholder="ABC234"
              value={input}
              onChange={(e) =>
                change(
                  e.target.value
                    .normalize("NFKC")
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "")
                    .slice(0, 6),
                )
              }
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <details>
              <summary>端末を変更する場合</summary>
              <label htmlFor="pin">進行役から受け取った再参加番号</label>
              <input
                id="pin"
                value={pin}
                maxLength={8}
                autoComplete="off"
                onChange={(e) =>
                  setPin(
                    e.target.value.replace(/[^a-f0-9]/gi, "").toUpperCase(),
                  )
                }
              />
            </details>
            {error && <p role="alert">{error}</p>}
            <button
              className="action"
              disabled={
                busy || !validCode(input) || (!!pin && pin.length !== 8)
              }
            >
              参加する
              <ArrowRight />
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Lobby({ v }: { v: View }) {
  const url = location.origin + "/?join=" + code;
  const [copied, copy] = useState(false);
  const [manual, manualCopy] = useState(false);
  if (v.role === "pair")
    return (
      <>
        <h1>ペア {v.pair} で参加しました</h1>
        <p>
          ペアで1台の画面を見ながら遊びます。
          <br />
          進行役がスタートするまでお待ちください。
        </p>
      </>
    );
  return (
    <div className="lobby">
      <div>
        <p>参加用ルームコード</p>
        <strong className="bigcode">{code}</strong>
        <p>
          ペアで1台、QRコードを読み取るか
          <br />
          ホームからコードを入力してください。
        </p>
        {v.role === "gm" && (
          <div className="links">
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  copy(true);
                  setTimeout(() => copy(false), 2000);
                } catch {
                  manualCopy(true);
                }
              }}
            >
              {copied ? <Check /> : <Link2 />}
              {copied ? "コピーしました" : "参加リンクをコピー"}
            </button>
            <a
              href={"/?room=" + code + "&role=screen"}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Monitor />
              投影画面を開く
            </a>
          </div>
        )}
        {manual && (
          <input
            aria-label="参加リンク"
            value={url}
            readOnly
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
      <QRCodeSVG
        value={url}
        size={200}
        marginSize={4}
        title="ルーム参加用QRコード"
      />
    </div>
  );
}

const next: Record<Phase, string> = {
  lobby: "ゲームを始める",
  quiz: "回答を締め切る",
  locked: "正解を公開",
  reveal: "次の場面へ",
  think: "話し合いを始める",
  talk: "振り返りへ",
  review: "次の場面へ",
  end: "ホームに戻る",
};
function Lesson({
  v,
  vote,
  disabled,
}: {
  v: View;
  vote: (value: Option) => void;
  disabled: boolean;
}) {
  const { phase, role, result, mine } = v;
  const solo = role === "solo";
  const [chosen, choose] = useState<Option>();
  const quiz = ["quiz", "locked", "reveal"].includes(phase);
  const content = v.prompt!;
  const invalid = v.history.some((h) => h.id === content.id && h.void);
  const answerable =
    !!v.pair && (phase === "quiz" || (phase === "think" && solo));
  const question = phase === "review" ? v.review?.followup : content.question;
  const show = phase === "reveal";
  return (
    <>
      <div className="eyebrow">
        {quiz ? <Zap /> : <PawPrint />}
        {quiz ? "防災クイズ" : "VERGEタイム"}
        <span>
          {v.index + 1} / {v.length}
        </span>
      </div>
      {phase !== "review" && (
        <p>
          <b className="scene">{content.scene}</b>
          {content.title}
        </p>
      )}
      <h1>{question}</h1>
      {phase !== "review" && (
        <div className="options">
          {(["A", "B"] as const).map((o) => {
            const picked = quiz ? o === mine : o === chosen;
            const correct = show && result?.answer === o;
            const inner = (
              <>
                <b>{o}</b>
                <span>{content.options[o]}</span>
                {(correct || (picked && !show)) && <CircleCheck />}
                {picked && show && !correct && <X />}
                {show && !solo && <small>{result?.scores[o]} 組</small>}
              </>
            );
            const cls =
              "option" + (correct ? " correct" : picked ? " selected" : "");
            return answerable ? (
              <button
                key={o}
                className={cls}
                disabled={disabled}
                aria-pressed={picked}
                onClick={() => (quiz ? vote(o) : choose(o))}
              >
                {inner}
              </button>
            ) : (
              <div key={o} className={cls}>
                {inner}
              </div>
            );
          })}
        </div>
      )}
      <div className="note" aria-live="polite">
        {phase === "quiz" &&
          (mine
            ? "回答 " + mine + " を受け付けました。変更できます。"
            : solo
              ? "どちらかを選んでください。"
              : v.pair
                ? "ペアで相談して回答をタップしてください。"
                : "ペアで相談して、手元の端末から回答しましょう。")}
        {phase === "locked" &&
          "回答を締め切りました。" +
            (v.pair
              ? mine
                ? "あなたの回答は " + mine + " です。"
                : "今回は未回答です。"
              : "")}
        {show && result && (
          <>
            <strong>
              {invalid ? (
                "この問題は無効になりました。"
              ) : (
                <>
                  正解は {result.answer}「{content.options[result.answer]}」
                </>
              )}
              {!invalid &&
                v.pair &&
                (result.lp ? "　+1 LP" : mine ? "　+0 LP" : "　未回答")}
            </strong>
            {!invalid && <p>{result.explanation}</p>}
            <a target="_blank" rel="noreferrer" href={result.source}>
              出典　{result.publisher}
              <ExternalLink />
            </a>
          </>
        )}
        {phase === "think" &&
          (solo
            ? "自分の考えに近い方を選んでみましょう。パスもできます。"
            : "まだ相手には伝えず、一人ずつ心の中で選びましょう。")}
        {phase === "talk" && (
          <>
            <strong>
              <MessageCircle />
              {solo ? "選んだ理由を考えよう" : "せーので指をさし、理由を話そう"}
            </strong>
            <p>
              {solo
                ? "もう一方を選ぶとしたら、どんな理由が考えられますか？"
                : "何を大事にして選びましたか？ 同じ答えでも理由を聞いてみましょう。パスもできます。"}
            </p>
          </>
        )}
        {phase === "review" && (
          <>
            <p>{v.review?.explanation}</p>
            <a href={v.review?.source} target="_blank" rel="noreferrer">
              参考　{v.review?.publisher}
              <ExternalLink />
            </a>
          </>
        )}
      </div>
    </>
  );
}

function Clock({ v }: { v: View }) {
  const [elapsed, set] = useState(v.elapsed);
  useEffect(() => {
    const start = Date.now() - v.elapsed;
    set(v.elapsed);
    if (v.paused) return;
    const timer = setInterval(() => set(Date.now() - start), 1000);
    return () => clearInterval(timer);
  }, [v]);
  const seconds = Math.max(
    0,
    (v.phase === "talk" ? 120 : v.phase === "think" ? 30 : 60) -
      Math.floor(elapsed / 1000),
  );
  return (
    <span className="clock">
      <Timer size={16} />
      目安 {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

function Results({ v }: { v: View }) {
  const [goal, setGoal] = useState("");
  const valid = v.history.filter((x) => !x.void).length;
  return (
    <>
      <div className="eyebrow">
        <Flag />
        体験終了
      </div>
      <h1>
        {v.pair
          ? "獲得ポイント　" + v.lp + " LP"
          : v.total + " 組が参加　全" + valid + "問"}
      </h1>
      {v.winners && v.role !== "solo" && (
        <div className="note">
          <strong>
            <Trophy />
            最高得点　{v.best} LP
          </strong>
          ペア {v.winners.join("、")}
        </div>
      )}
      <h3>今日から始められる備えは？</h3>
      {v.pair ? (
        <div className="goals">
          {["備蓄を確認する", "連絡方法を決める", "避難先を調べる"].map((x) => (
            <button
              key={x}
              aria-pressed={goal === x}
              onClick={() => setGoal(x)}
            >
              {goal === x && <Check size={18} />}
              {x}
            </button>
          ))}
        </div>
      ) : (
        <p>ペアで一つずつ、今日の気づきを共有しましょう。</p>
      )}
      <details>
        <summary>クイズの振り返り（{valid}問）</summary>
        {v.history
          .filter((x) => !x.void)
          .map((h) => (
            <article key={h.id}>
              <b>{h.question}</b>
              <p>
                正解　{h.answer}
                {v.pair && "　／　回答　" + (h.mine ?? "未回答")}
              </p>
              <p>{h.explanation}</p>
            </article>
          ))}
      </details>
      {v.survey && (
        <a className="survey" href={v.survey} target="_blank" rel="noreferrer">
          <QRCodeSVG value={v.survey} size={120} marginSize={4} />
          任意アンケートに回答
          <ExternalLink />
        </a>
      )}
    </>
  );
}
function Game() {
  const { view: v, send, online, error, pending } = useRoom();
  const [confirm, ask] = useState<{ label: string; action: Action }>();
  const [kit, setKit] = useState("");
  const ctrl = v?.role === "gm" || v?.role === "solo";
  const gm = v?.role === "gm",
    phase = v?.phase,
    solo = v?.role === "solo";
  const busy = !online || pending;
  useEffect(() => {
    window.scrollTo(0, 0);
    ask(undefined);
  }, [v?.revision]);
  function advance() {
    if (!v) return;
    if (v.phase === "end") {
      location.assign("/");
      return;
    }
    if (v.phase === "quiz" && !solo && v.count < v.total) {
      ask({
        label:
          "未回答が" + (v.total - v.count) + "組あります。締め切りますか？",
        action: { type: "advance" },
      });
      return;
    }
    send({ type: "advance" });
  }
  const running = phase !== "end" && phase !== "lobby";
  const finishedCard = phase === "review" || phase === "reveal";
  return (
    <div className="app game">
      <Header />
      <main className={"panel " + (role === "screen" ? "screen" : "")}>
        {!online && (
          <div role="status">
            {error || "ルームに接続中…"} {error && <a href="/">ホームに戻る</a>}
          </div>
        )}
        {v && (
          <>
            <div className="status">
              <span>
                <Radio size={17} />
                {solo
                  ? "ひとりで体験"
                  : gm
                    ? "進行役"
                    : v.role === "screen"
                      ? "会場スクリーン"
                      : "ペア " + v.pair}{" "}
                ・ {courses[v.course]}
              </span>
              {running && ["quiz", "think", "talk"].includes(v.phase) && (
                <Clock v={v} />
              )}
              <span>
                {v.pair ? (
                  <>
                    <Heart size={17} fill="currentColor" />
                    {v.lp} LP
                  </>
                ) : (
                  <>
                    <UsersRound size={18} />
                    {["quiz", "locked", "reveal"].includes(v.phase)
                      ? v.count + " / " + v.total + " 組が回答"
                      : v.total + " 組が参加中"}
                  </>
                )}
              </span>
            </div>
            {running && (
              <progress
                aria-label="進み具合"
                value={v.index + 1}
                max={v.length}
              />
            )}
            <section key={v.index + "-" + (phase === "talk" ? "think" : phase)}>
              {phase === "lobby" ? (
                <Lobby v={v} />
              ) : phase === "end" ? (
                <Results v={v} />
              ) : v.paused ? (
                <h1>一時停止中</h1>
              ) : (
                <Lesson
                  v={v}
                  disabled={busy}
                  vote={(value) => send({ type: "vote", value })}
                />
              )}
            </section>
            {gm && v.note && !v.paused && (
              <p className="memo">進行メモ　{v.note}</p>
            )}
            {online && error && <p role="alert">{error}</p>}
            <div className="controls">
              {ctrl && running && (
                <button
                  className="aux"
                  disabled={busy}
                  onClick={() => send({ type: "pause" })}
                >
                  {v.paused ? <Play /> : <Pause />}
                  {v.paused ? "再開" : "一時停止"}
                </button>
              )}
              {ctrl && running && !finishedCard && !v.paused && (
                <button
                  className="aux"
                  disabled={busy}
                  onClick={() =>
                    ask({
                      label: "この設問を飛ばしますか？",
                      action: { type: "skip" },
                    })
                  }
                >
                  スキップ
                </button>
              )}
              {ctrl || phase === "end" ? (
                !v.paused && (
                  <button
                    className="action"
                    onClick={advance}
                    disabled={
                      phase !== "end" &&
                      (busy ||
                        !v.total ||
                        (solo && phase === "quiz" && !v.mine))
                    }
                  >
                    {phase === "end" && <House />}
                    {pending
                      ? "送信中…"
                      : solo && phase === "quiz"
                        ? "答え合わせ"
                        : solo && phase === "think"
                          ? "理由を考える"
                          : finishedCard && v.index === v.length - 1
                            ? "結果を見る"
                            : next[v.phase]}
                    <ArrowRight />
                  </button>
                )
              ) : (
                <span>
                  {pending ? "送信中…" : "進行役の操作で次に進みます"}
                </span>
              )}
            </div>
            {gm && v.roster && phase !== "end" && (
              <>
                <div className="roster">
                  {v.roster.map((p) => (
                    <span key={p.num}>
                      ペア {p.num}　
                      {p.paper ? "紙" : p.online ? "接続中" : "未接続"}
                      {p.answered && <Check size={16} />}
                      {p.paper &&
                        phase === "quiz" &&
                        (["A", "B"] as const).map((value) => (
                          <button
                            className="aux"
                            disabled={busy || v.paused}
                            key={value}
                            aria-pressed={p.vote === value}
                            onClick={() =>
                              send({ type: "vote", value, paper: p.num })
                            }
                          >
                            {value}
                          </button>
                        ))}
                    </span>
                  ))}
                </div>
                <details>
                  <summary>
                    <Settings2 size={18} /> 進行管理・予備教材
                  </summary>
                  <div className="links">
                    {phase === "lobby" && (
                      <button
                        disabled={busy}
                        onClick={() => send({ type: "paper" })}
                      >
                        紙で参加するペアを追加
                      </button>
                    )}
                    <button
                      disabled={busy}
                      onClick={() =>
                        downloadKit()
                          .then(() =>
                            setKit(
                              "保存したHTMLを開くと、通信なしで進行できます。",
                            ),
                          )
                          .catch(() =>
                            setKit("保存に失敗しました。再度お試しください。"),
                          )
                      }
                    >
                      <Download />
                      紙進行用の台本を保存
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        ask({
                          label: "ここでゲームを終了しますか？",
                          action: { type: "end" },
                        })
                      }
                    >
                      途中終了
                    </button>
                  </div>
                  <p>{kit}</p>
                  <p>
                    端末交代時のみ再参加番号を発行します。新端末でルームコードと番号を入力すると旧端末の権限が失効します。
                  </p>
                  {v.roster
                    .filter((p) => !p.paper)
                    .map((p) => (
                      <div key={p.num} className="row">
                        <span>
                          ペア {p.num}　{p.lp} LP
                        </span>
                        <button
                          disabled={busy}
                          onClick={() =>
                            send({ type: "transfer", pair: p.num })
                          }
                        >
                          {p.pin
                            ? "再参加番号 " + p.pin + "（5分間）"
                            : "再参加番号を発行"}
                        </button>
                      </div>
                    ))}
                  {v.history.map((h) => (
                    <div className="row" key={h.id}>
                      <span>{h.question}</span>
                      <button
                        className="aux"
                        disabled={busy || h.void}
                        onClick={() =>
                          ask({
                            label:
                              "この問題を無効にして全組の得点を再計算しますか？",
                            action: { type: "void", id: h.id },
                          })
                        }
                      >
                        {h.void ? "無効" : "無効化"}
                      </button>
                    </div>
                  ))}
                  <p>教材版　{v.edition}</p>
                </details>
              </>
            )}
          </>
        )}
      </main>
      {confirm && v && (
        <Modal title={confirm.label} close={() => ask(undefined)}>
          <button
            className="action"
            disabled={busy}
            onClick={() => {
              send(confirm.action);
              ask(undefined);
            }}
          >
            実行する
          </button>
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(code ? <Game /> : <Home />);
