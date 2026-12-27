"use client";

import { Download, Expand, Shuffle, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useLanding } from "@/components/landing-provider";
import type { Locale } from "@/lib/landing-api";
import { drawScrap, layoutQuilt, quiltColumns, stampText, type Cell } from "@/lib/quilt";
import "./word-board.css";

function Scrap({ cell, columns, rows, locale, picked, onPick, onRemove }: { cell: Cell; columns: number; rows: number; locale: Locale; picked: boolean; onPick?: () => void; onRemove?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    let active = true;
    const draw = () => {
      const ctx = node.getContext("2d");
      // offsetWidth ignores the falling animation's transform.
      if (!ctx || !node.offsetWidth) return;
      const ratio = Math.min(3, devicePixelRatio || 1);
      node.width = Math.round(node.offsetWidth * ratio);
      node.height = Math.round(node.offsetHeight * ratio);
      drawScrap(ctx, cell, node.width, node.height, node.width / cell.width, getComputedStyle(node).fontFamily, cell.word ? stampText(cell.word.createdAt, locale) : "");
    };
    const observer = new ResizeObserver(draw);
    observer.observe(node);
    void document.fonts.ready.then(() => { if (active) draw(); });
    return () => { active = false; observer.disconnect(); };
  }, [cell, locale]);
  const place = {
    left: `${cell.column / columns * 100}%`, top: `${cell.row / rows * 100}%`,
    width: `${cell.width / columns * 100}%`, height: `${cell.height / rows * 100}%`,
    "--tilt": `${(cell.word?.id ?? 0) % 2 ? 14 : -14}deg`,
  } as React.CSSProperties;
  if (!cell.word) return <li aria-hidden="true" className="scrap" style={place}><canvas ref={canvas} /></li>;
  return <li className="scrap" data-word data-picked={picked || undefined} style={place} onClick={onPick}>
    <canvas ref={canvas} aria-hidden="true" />
    <span className="sr-only">{cell.word.text}, {stampText(cell.word.createdAt, locale)}</span>
    {onRemove && <button type="button" className="scrap-remove" onClick={onRemove} aria-label={locale === "fr" ? `Retirer « ${cell.word.text} »` : `Remove “${cell.word.text}”`}><X aria-hidden="true" /></button>}
  </li>;
}

function QuiltView({ columns, removable }: { columns?: number; removable?: boolean }) {
  const [picked, setPicked] = useState<number | null>(null);
  const { locale, words, boardSalt, removeWord } = useLanding();
  const quilt = useMemo(() => layoutQuilt(words, columns ?? quiltColumns(words), boardSalt), [words, columns, boardSalt]);
  return <ul className="quilt" style={{ aspectRatio: `${quilt.columns} / ${quilt.rows}`, "--quilt-ratio": quilt.columns / quilt.rows } as React.CSSProperties}>
    {quilt.cells.map(cell => <Scrap key={cell.word ? `w${cell.word.id}` : `p${cell.column}:${cell.row}`} cell={cell} columns={quilt.columns} rows={quilt.rows} locale={locale} picked={cell.word?.id === picked} onPick={removable && cell.word ? () => setPicked(cell.word!.id) : undefined} onRemove={removable && cell.word ? () => removeWord(cell.word!.id) : undefined} />)}
  </ul>;
}

/** Beside the film: every word so far, the newest one falling into place. */
export function WordBoard() {
  const { locale, downloadBoard, openBoard } = useLanding();
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  return <section className="word-board" aria-label={t("Des mots qui trouvent leur place", "Words finding their place")}>
    <div className="word-board-quilt"><QuiltView /></div>
    <div className="word-board-actions">
      <button type="button" onClick={openBoard}><Expand aria-hidden="true" />{t("Voir en grand", "See it large")}</button>
      <button type="button" onClick={() => void downloadBoard()}><Download aria-hidden="true" />{t("Garder en PNG", "Keep as PNG")}</button>
    </div>
  </section>;
}

const NARROW = "(max-width: 640px)";
const isNarrow = () => matchMedia(NARROW).matches;
function watchNarrow(notify: () => void) {
  const query = matchMedia(NARROW);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export function BoardChip() {
  const { locale, words, openBoard } = useLanding();
  return <button type="button" className="board-chip" onClick={openBoard}>
    <span aria-hidden="true" /> {locale === "fr" ? `Mes mots (${words.length})` : `My words (${words.length})`}
  </button>;
}

export function BoardDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { locale, words, shuffleBoard, downloadBoard } = useLanding();
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  const dialog = useRef<HTMLDialogElement>(null);
  const narrow = useSyncExternalStore(watchNarrow, isNarrow, () => false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  return <dialog ref={dialog} className="board-dialog" aria-labelledby="board-title" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    {open && <div className="board-dialog-body">
      <header>
        <h2 id="board-title">{words.length ? t("Un peu de douceur à garder avec soi.", "A little softness to keep with you.") : t("Pas encore de mots ? Ce n’est pas grave.", "No words yet? That’s all right.")}</h2>
        <button type="button" onClick={onClose} aria-label={t("Fermer", "Close")}><X aria-hidden="true" /></button>
      </header>
      <div className="board-dialog-quilt"><QuiltView columns={narrow ? 3 : undefined} removable /></div>
      <footer>
        <p role="status">{failed ? t("L’image n’a pas pu être créée. Réessaie.", "The image could not be made. Try again.") : t("Tes mots restent sur cet appareil. Touche un morceau pour le retirer ; fermer le site efface tout.", "Your words stay on this device. Touch a scrap to remove it; closing the site erases everything.")}</p>
        <button type="button" disabled={!words.length} onClick={shuffleBoard}><Shuffle aria-hidden="true" />{t("Changer les tissus", "Change the fabrics")}</button>
        <button type="button" data-primary disabled={!words.length} onClick={() => void downloadBoard().then(done => setFailed(!done))}><Download aria-hidden="true" />{t("Télécharger en PNG", "Download as PNG")}</button>
      </footer>
    </div>}
  </dialog>;
}
