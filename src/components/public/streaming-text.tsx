import { type ReactElement, useEffect, useRef, useState } from "react";

interface StreamingTextProps {
  text: string;
  speed?: number;
}

interface MaterializedToken {
  part: string;
  start: number;
  isSpace: boolean;
  chars: ReactElement<{ children: string }>[];
}

interface MaterializedText {
  visible: string;
  nodes: ReactElement[];
  lastToken: MaterializedToken | null;
}

const EMPTY_MATERIALIZED_TEXT: MaterializedText = {
  visible: "",
  nodes: [],
  lastToken: null,
};

function wordNode(token: MaterializedToken, generation: number) {
  return (
    <span key={`w${generation}-${token.start}`} className="public-experience__word">
      {token.chars}
    </span>
  );
}

function appendVisibleText(
  previous: MaterializedText,
  visible: string,
  generation: number,
): MaterializedText {
  if (!visible.startsWith(previous.visible)) {
    previous = EMPTY_MATERIALIZED_TEXT;
  }

  const suffix = visible.slice(previous.visible.length);
  if (suffix === "") return previous;

  const nodes = previous.nodes.slice();
  let lastToken = previous.lastToken;
  let offset = previous.visible.length;

  for (const part of suffix.split(/(\s+)/)) {
    if (part === "") continue;

    const isSpace = /^\s+$/.test(part);
    const continuingToken = lastToken?.isSpace === isSpace ? lastToken : null;
    if (continuingToken) {
      const combinedPart = continuingToken.part + part;
      if (isSpace) {
        nodes[nodes.length - 1] = (
          <span key={`s${generation}-${continuingToken.start}`}>{combinedPart}</span>
        );
        lastToken = { ...continuingToken, part: combinedPart };
      } else {
        const combinedChars = Array.from(combinedPart);
        const chars = combinedChars.map((char, index) => {
          const existing = continuingToken.chars[index];
          if (existing?.props.children === char) return existing;
          return (
            <span
              key={`c${generation}-${continuingToken.start + index}`}
              className="public-experience__char"
            >
              {char}
            </span>
          );
        });
        lastToken = { ...continuingToken, part: combinedPart, chars };
        nodes[nodes.length - 1] = wordNode(lastToken, generation);
      }
    } else if (isSpace) {
      lastToken = { part, start: offset, isSpace, chars: [] };
      nodes.push(<span key={`s${generation}-${offset}`}>{part}</span>);
    } else {
      const tokenStart = offset;
      const chars = Array.from(part).map((char, index) => (
        <span
          key={`c${generation}-${tokenStart + index}`}
          className="public-experience__char"
        >
          {char}
        </span>
      ));
      lastToken = { part, start: tokenStart, isSpace, chars };
      nodes.push(wordNode(lastToken, generation));
    }

    offset += part.length;
  }

  return { visible, nodes, lastToken };
}

export function StreamingText({ text, speed = 28 }: StreamingTextProps) {
  const [materialized, setMaterialized] = useState(EMPTY_MATERIALIZED_TEXT);
  const shownRef = useRef(0);
  // Bumped whenever a new utterance starts; folded into the per-letter keys so
  // React remounts the spans and replays their entrance animation.
  const generationRef = useRef(0);
  const prevTextRef = useRef("");

  useEffect(() => {
    // A new utterance is one that doesn't continue what we were already showing.
    if (!text.startsWith(prevTextRef.current)) {
      shownRef.current = 0;
      generationRef.current += 1;
      setMaterialized(EMPTY_MATERIALIZED_TEXT);
    }
    prevTextRef.current = text;

    let rafId = 0;
    let last = 0;
    const tick = (t: number) => {
      if (!last) last = t;
      const dt = (t - last) / 1000;
      last = t;
      if (shownRef.current < text.length) {
        shownRef.current = Math.min(text.length, shownRef.current + Math.max(1, speed * dt));
        const visible = text.slice(0, Math.floor(shownRef.current));
        setMaterialized((previous) => appendVisibleText(previous, visible, generationRef.current));
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [text, speed]);

  return <>{materialized.nodes}</>;
}
