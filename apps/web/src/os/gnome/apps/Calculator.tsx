import { useEffect, useRef, useState } from 'react';
import type { AppProps } from '../../../kernel/types';
import { setWindowArgs } from '../../../kernel/windows';
import { HeaderEnd, HeaderTitle } from '../shell/WindowFrame';
import { Sym } from '../icons';
import { openPopover } from '../ui';
import './apps.css';

/** Safe recursive-descent evaluator: + − × ÷ ^ % √ ( ) and constants π, e. */
export function evaluate(src: string): number {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, `(${Math.PI})`).replace(/\be\b/g, `(${Math.E})`).replace(/\s+/g, '');
  let i = 0;
  const peek = () => s[i];
  const eat = (c: string) => (s[i] === c ? (i++, true) : false);
  function expr(): number {
    let v = term();
    for (;;) {
      if (eat('+')) v += term();
      else if (eat('-')) v -= term();
      else return v;
    }
  }
  function term(): number {
    let v = power();
    for (;;) {
      if (eat('*')) v *= power();
      else if (eat('/')) {
        const d = power();
        if (d === 0) throw new Error('Division by zero is undefined');
        v /= d;
      } else if (peek() === '(' || peek() === '√' || /[0-9.]/.test(peek() ?? '')) v *= power();
      else return v;
    }
  }
  function power(): number {
    const b = unary();
    if (eat('^')) return Math.pow(b, power());
    return b;
  }
  function unary(): number {
    if (eat('-')) return -unary();
    if (eat('+')) return unary();
    if (eat('√')) return Math.sqrt(unary());
    return postfix(atom());
  }
  function postfix(v: number): number {
    for (;;) {
      if (eat('%')) v /= 100;
      else if (eat('²')) v *= v;
      else if (eat('!')) {
        if (v < 0 || !Number.isInteger(v) || v > 170) throw new Error('Factorial is only defined for natural numbers');
        let r = 1;
        for (let k = 2; k <= v; k++) r *= k;
        v = r;
      } else return v;
    }
  }
  function atom(): number {
    if (eat('(')) {
      const v = expr();
      eat(')');
      return v;
    }
    const m = /^\d*\.?\d+(e[+-]?\d+)?|^\d+\.?/.exec(s.slice(i));
    if (!m) throw new Error('Malformed expression');
    i += m[0].length;
    return parseFloat(m[0]);
  }
  const v = expr();
  if (i < s.length) throw new Error('Malformed expression');
  if (!Number.isFinite(v)) throw new Error('Overflow');
  return v;
}

const fmt = (n: number) => {
  const r = Math.round(n * 1e12) / 1e12;
  return Math.abs(r) >= 1e15 ? r.toExponential(9) : r.toLocaleString('en-US', { maximumFractionDigits: 12, useGrouping: false });
};

const KEYS: [string, string, string?][] = [
  ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '÷', 'op'], ['⌫', 'back', 'op'], ['C', 'clear', 'op'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['×', '×', 'op'], ['(', '(', 'op'], [')', ')', 'op'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['−', '−', 'op'], ['x²', '²', 'op'], ['√', '√', 'op'],
  ['0', '0'], ['.', '.'], ['%', '%', 'op'], ['+', '+', 'op'], ['=', '=', 'eq'],
];

export default function Calculator({ win, args }: AppProps) {
  const [expr, setExpr] = useState<string>((args.expr as string) ?? '');
  const [history, setHistory] = useState<{ e: string; r: string }[]>((args.history as { e: string; r: string }[]) ?? []);
  const [error, setError] = useState('');
  const [justEvaluated, setJustEvaluated] = useState(false);
  const histRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setWindowArgs(win.id, { expr, history: history.slice(-20) });
  }, [expr, history, win.id]);
  useEffect(() => {
    histRef.current?.scrollTo({ top: histRef.current.scrollHeight });
  }, [history]);

  const press = (k: string) => {
    setError('');
    if (k === 'clear') return (setExpr(''), setJustEvaluated(false));
    if (k === 'back') return setExpr((e) => e.slice(0, -1));
    if (k === '=') {
      if (!expr.trim()) return;
      try {
        const r = fmt(evaluate(expr));
        setHistory((h) => [...h, { e: expr, r }]);
        setExpr(r);
        setJustEvaluated(true);
      } catch (e) {
        setError((e as Error).message);
      }
      return;
    }
    const isOp = /^[+−×÷^%²!)]$/.test(k);
    setExpr((e) => (justEvaluated && !isOp ? k : e + k));
    setJustEvaluated(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const map: Record<string, string> = { '*': '×', '/': '÷', '-': '−', Enter: '=', '=': '=', Backspace: 'back', Escape: 'clear', Delete: 'clear' };
    const k = map[e.key] ?? (/^[0-9.+()%^!]$/.test(e.key) ? e.key : null);
    if (k) {
      e.preventDefault();
      press(k);
    }
  };

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  return (
    <div className="gcalc" tabIndex={0} ref={rootRef} onKeyDown={onKey}>
      <HeaderTitle>
        <span className="gn-hb-title-text">Basic</span>
      </HeaderTitle>
      <HeaderEnd>
        <button
          className="gn-hb-btn"
          title="Main Menu"
          onClick={(e) =>
            openPopover(e.currentTarget, [
              { label: 'Copy Result', onClick: () => void navigator.clipboard?.writeText(expr) },
              { label: 'Clear History', disabled: !history.length, onClick: () => setHistory([]) },
            ])
          }
        >
          <Sym name="menu" />
        </button>
      </HeaderEnd>
      <div className="gcalc-display">
        <div className="gcalc-history" ref={histRef}>
          {history.map((h, i) => (
            <div key={i} className="gcalc-hrow">
              <button onClick={() => setExpr((x) => (justEvaluated ? h.e : x + h.e))}>{h.e}</button>
              <button className="res" onClick={() => setExpr((x) => (justEvaluated ? h.r : x + h.r))}>
                {h.r}
              </button>
            </div>
          ))}
        </div>
        <div className="gcalc-entry">{expr || '0'}</div>
        <div className="gcalc-error">{error}</div>
      </div>
      <div className="gcalc-keys">
        {KEYS.map(([label, k, cls]) => (
          <button key={label} className={`gcalc-key ${cls ?? ''} ${k === '=' ? 'eq' : ''}`} onClick={() => press(k)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
