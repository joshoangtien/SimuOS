import { useEffect, useRef, useState } from 'react';
import type { AppProps } from '../../../kernel/types';
import { Glyph } from '../icons';
import './apps.css';

type Op = '+' | '−' | '×' | '÷';

const compute = (a: number, op: Op, b: number): number => {
  switch (op) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      if (b === 0) throw new Error('Cannot divide by zero');
      return a / b;
  }
};

const clean = (n: number) => {
  if (!Number.isFinite(n)) throw new Error('Overflow');
  return Number.parseFloat(n.toPrecision(15));
};

export function fmt(s: string) {
  if (/e/i.test(s)) return s;
  const [int, dec] = s.split('.');
  const neg = int.startsWith('-');
  const digits = (neg ? int.slice(1) : int).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + digits + (dec !== undefined ? '.' + dec : '');
}

const toStr = (n: number) => {
  const s = String(clean(n));
  return s.length > 17 ? n.toExponential(10).replace(/\.?0+e/, 'e') : s;
};

interface State {
  display: string;
  acc: number | null;
  op: Op | null;
  expr: string;
  reset: boolean;
  repeat: { op: Op; b: number } | null;
  error: string | null;
}

const INIT: State = { display: '0', acc: null, op: null, expr: '', reset: false, repeat: null, error: null };

export default function Calculator(_: AppProps) {
  const [s, setS] = useState<State>(INIT);
  const [history, setHistory] = useState<{ expr: string; result: string }[]>([]);
  const [memory, setMemory] = useState<number[]>([]);
  const [showHist, setShowHist] = useState(false);
  const [pressed, setPressed] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const cur = () => Number(s.display);

  // Discrete input events re-render synchronously, so reading `s` here is current.
  // (Not a functional updater: `fn` may record history and must run exactly once.)
  const apply = (fn: (st: State) => State) => {
    try {
      setS(fn(s));
    } catch (e) {
      setS({ ...INIT, display: (e as Error).message, error: (e as Error).message });
    }
  };

  const digit = (d: string) =>
    apply((st) => {
      if (st.error) st = INIT;
      if (st.reset) return { ...st, display: d === '.' ? '0.' : d, reset: false };
      if (d === '.' && st.display.includes('.')) return st;
      if (st.display.replace(/[-.]/g, '').length >= 16) return st;
      return { ...st, display: st.display === '0' && d !== '.' ? d : st.display + d };
    });

  const operator = (op: Op) =>
    apply((st) => {
      if (st.error) return st;
      const v = Number(st.display);
      if (st.acc !== null && st.op && !st.reset) {
        const r = clean(compute(st.acc, st.op, v));
        return { ...st, acc: r, display: toStr(r), op, expr: `${fmt(toStr(r))} ${op}`, reset: true, repeat: null };
      }
      return { ...st, acc: v, op, expr: `${fmt(st.display)} ${op}`, reset: true, repeat: null };
    });

  const equals = () =>
    apply((st) => {
      if (st.error) return INIT;
      if (st.op && st.acc !== null) {
        const b = Number(st.display);
        const r = clean(compute(st.acc, st.op, b));
        const expr = `${fmt(toStr(st.acc))} ${st.op} ${fmt(toStr(b))} =`;
        setHistory((h) => [{ expr, result: toStr(r) }, ...h].slice(0, 30));
        return { ...st, display: toStr(r), acc: null, op: null, expr, reset: true, repeat: { op: st.op, b } };
      }
      if (st.repeat) {
        const a = Number(st.display);
        const r = clean(compute(a, st.repeat.op, st.repeat.b));
        const expr = `${fmt(toStr(a))} ${st.repeat.op} ${fmt(toStr(st.repeat.b))} =`;
        setHistory((h) => [{ expr, result: toStr(r) }, ...h].slice(0, 30));
        return { ...st, display: toStr(r), expr, reset: true };
      }
      return { ...st, expr: `${fmt(st.display)} =`, reset: true };
    });

  const unary = (kind: 'sq' | 'sqrt' | 'inv' | 'neg' | 'pct') =>
    apply((st) => {
      if (st.error) return st;
      const v = Number(st.display);
      if (kind === 'neg') return { ...st, display: st.display.startsWith('-') ? st.display.slice(1) : st.display === '0' ? '0' : '-' + st.display };
      let r: number;
      let label: string;
      if (kind === 'sq') (r = v * v), (label = `sqr(${fmt(st.display)})`);
      else if (kind === 'sqrt') {
        if (v < 0) throw new Error('Invalid input');
        r = Math.sqrt(v);
        label = `√(${fmt(st.display)})`;
      } else if (kind === 'inv') {
        if (v === 0) throw new Error('Cannot divide by zero');
        r = 1 / v;
        label = `1/(${fmt(st.display)})`;
      } else {
        r = st.acc !== null && (st.op === '+' || st.op === '−') ? (st.acc * v) / 100 : v / 100;
        label = fmt(toStr(r));
      }
      r = clean(r);
      return { ...st, display: toStr(r), expr: st.op ? `${fmt(toStr(st.acc!))} ${st.op} ${label}` : label, reset: true };
    });

  const back = () =>
    apply((st) => {
      if (st.error) return INIT;
      if (st.reset) return { ...st, expr: '' };
      const d = st.display.length <= 1 || (st.display.length === 2 && st.display.startsWith('-')) ? '0' : st.display.slice(0, -1);
      return { ...st, display: d };
    });

  const press = (key: string, fn: () => void) => {
    setPressed(key);
    setTimeout(() => setPressed((p) => (p === key ? null : p)), 120);
    fn();
  };

  useEffect(() => {
    const el = root.current!;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (/^[0-9]$/.test(k)) press(k, () => digit(k));
      else if (k === '.' || k === ',') press('.', () => digit('.'));
      else if (k === '+') press('+', () => operator('+'));
      else if (k === '-') press('−', () => operator('−'));
      else if (k === '*') press('×', () => operator('×'));
      else if (k === '/') (e.preventDefault(), press('÷', () => operator('÷')));
      else if (k === 'Enter' || k === '=') (e.preventDefault(), press('=', equals));
      else if (k === 'Backspace') press('⌫', back);
      else if (k === 'Escape') press('C', () => setS(INIT));
      else if (k === 'Delete') press('CE', () => apply((st) => ({ ...st, display: '0' })));
      else if (k === '%') press('%', () => unary('pct'));
      else if (k === 'F9') press('±', () => unary('neg'));
      else if (k === 'r' || k === 'R') press('1/x', () => unary('inv'));
      else if (k === '@') press('√', () => unary('sqrt'));
      else if (e.ctrlKey && k.toLowerCase() === 'c') navigator.clipboard?.writeText(s.display);
      else if (e.ctrlKey && k.toLowerCase() === 'v')
        navigator.clipboard?.readText().then((t) => {
          const n = Number(t.replace(/,/g, ''));
          if (Number.isFinite(n)) setS((st) => ({ ...st, display: String(n), reset: false }));
        });
      else if (e.ctrlKey && k.toLowerCase() === 'h') setShowHist((v) => !v);
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  });

  useEffect(() => root.current?.focus(), []);

  const B = (label: React.ReactNode, key: string, fn: () => void, cls = '') => (
    <button key={key} className={`calc-btn ${cls} ${pressed === key ? 'pressed' : ''}`} onClick={() => press(key, fn)}>
      {label}
    </button>
  );

  const len = s.display.length;
  const fontSize = len > 16 ? 26 : len > 12 ? 34 : 46;

  return (
    <div className={`calc ${showHist ? 'with-hist' : ''}`} ref={root} tabIndex={0}>
      <div className="calc-main">
        <div className="calc-top">
          <span className="calc-mode">
            <Glyph name="menu" size={16} /> Standard
          </span>
          <button className="w11-icon-btn" title="History (Ctrl+H)" onClick={() => setShowHist(!showHist)}>
            <Glyph name="history" size={16} />
          </button>
        </div>
        <div className="calc-expr">{s.expr}</div>
        <div className="calc-display" style={{ fontSize }}>
          {s.error ?? fmt(s.display)}
        </div>
        <div className="calc-mem">
          <button disabled={!memory.length} onClick={() => setMemory([])}>MC</button>
          <button disabled={!memory.length} onClick={() => memory.length && setS((st) => ({ ...st, display: toStr(memory[0]), reset: true }))}>MR</button>
          <button onClick={() => setMemory((m) => (m.length ? [clean(m[0] + cur()), ...m.slice(1)] : [cur()]))}>M+</button>
          <button onClick={() => setMemory((m) => (m.length ? [clean(m[0] - cur()), ...m.slice(1)] : [-cur()]))}>M−</button>
          <button onClick={() => setMemory((m) => [cur(), ...m])}>MS</button>
        </div>
        <div className="calc-grid">
          {B('%', '%', () => unary('pct'))}
          {B('CE', 'CE', () => apply((st) => ({ ...(st.error ? INIT : st), display: '0' })))}
          {B('C', 'C', () => setS(INIT))}
          {B(<Glyph name="back" size={16} />, '⌫', back)}
          {B('¹⁄ₓ', '1/x', () => unary('inv'))}
          {B('x²', 'x²', () => unary('sq'))}
          {B('²√x', '√', () => unary('sqrt'))}
          {B('÷', '÷', () => operator('÷'), 'op')}
          {['7', '8', '9'].map((d) => B(d, d, () => digit(d), 'num'))}
          {B('×', '×', () => operator('×'), 'op')}
          {['4', '5', '6'].map((d) => B(d, d, () => digit(d), 'num'))}
          {B('−', '−', () => operator('−'), 'op')}
          {['1', '2', '3'].map((d) => B(d, d, () => digit(d), 'num'))}
          {B('+', '+', () => operator('+'), 'op')}
          {B('+/−', '±', () => unary('neg'), 'num')}
          {B('0', '0', () => digit('0'), 'num')}
          {B('.', '.', () => digit('.'), 'num')}
          {B('=', '=', equals, 'eq')}
        </div>
      </div>
      {showHist && (
        <div className="calc-hist">
          <div className="calc-hist-title">History</div>
          {history.length === 0 && <div className="calc-hist-empty">There's no history yet</div>}
          {history.map((h, i) => (
            <button key={i} className="calc-hist-item" onClick={() => setS({ ...INIT, display: h.result, expr: h.expr, reset: true })}>
              <span>{h.expr}</span>
              <b>{fmt(h.result)}</b>
            </button>
          ))}
          {history.length > 0 && (
            <button className="w11-icon-btn calc-hist-clear" title="Clear history" onClick={() => setHistory([])}>
              <Glyph name="delete" size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
