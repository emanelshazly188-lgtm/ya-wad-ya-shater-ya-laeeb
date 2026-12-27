/**
 * Isolates Latin/mathematical equations inside Arabic RTL sentences so formulas
 * like "3x - 3 = 9" or "2 × 3 + 4 = 10" never visually reverse in RTL mode.
 */
export function BidiMathText({ text }: { text: string }) {
  if (!text) return null;
  // Match math equations (Arabic/Latin digits, x/y/س, operators = + - × ÷ * / ^) or parenthesized English
  const tokenRegex = /((?:\d*\s*[xXyY]\s*[+\-×÷*/^]\s*\d+\s*=\s*-?\d+)|(?:\d+\s*[+\-×÷*/]\s*\d+(?:\s*[+\-×÷*/=]\s*\d+)+)|(?:\{\s*\d+\s*\}))/g;
  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        const isFormula =
          /^\d*\s*[xXyY]\s*[+\-×÷*/^]/.test(part) ||
          /^\d+\s*[+\-×÷*/]\s*\d+/.test(part) ||
          /^\{\s*\d+\s*\}$/.test(part);
        if (isFormula) {
          return (
            <bdi
              key={idx}
              dir="ltr"
              style={{
                display: 'inline-block',
                direction: 'ltr',
                unicodeBidi: 'isolate',
                fontWeight: 800,
                paddingInline: 4,
              }}
            >
              {part}
            </bdi>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}
