'use client';

import { useRef } from 'react';

interface OtpSlotInputProps {
  value: string;
  onChange: (next: string) => void;
  length?: number;
  disabled?: boolean;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Saisie OTP avec effet "machine à sous" (tambour vertical 0–9 qui défile
 * à chaque chiffre saisi), inspiré de references/otpanimate.jpeg et adapté
 * aux couleurs chaudes de Triple R Délices.
 */
export function OtpSlotInput({
  value,
  onChange,
  length = 6,
  disabled = false,
}: OtpSlotInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  function setDigitAt(index: number, char: string) {
    const clean = char.replace(/\D/g, '').slice(-1);
    const chars = value.padEnd(length, ' ').split('').slice(0, length);
    chars[index] = clean || ' ';
    const next = chars.join('').replace(/ +$/, '');
    onChange(next);

    if (clean && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const chars = value.padEnd(length, ' ').split('').slice(0, length);
      if (chars[index].trim()) {
        chars[index] = ' ';
        onChange(chars.join('').replace(/ +$/, ''));
      } else if (index > 0) {
        chars[index - 1] = ' ';
        onChange(chars.join('').replace(/ +$/, ''));
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    const targetIdx = Math.min(pasted.length, length - 1);
    inputRefs.current[targetIdx]?.focus();
  }

  return (
    <div
      className="flex items-center justify-center gap-2 sm:gap-2.5"
      role="group"
      aria-label={`Code de vérification à ${length} chiffres`}
    >
      {Array.from({ length }).map((_, idx) => {
        const rawChar = value[idx] ?? '';
        const hasDigit = /^\d$/.test(rawChar);
        const digitNum = hasDigit ? Number(rawChar) : 0;

        return (
          <div
            key={idx}
            className={`relative h-14 w-11 overflow-hidden rounded-2xl border-2 bg-white shadow-sm transition-all sm:h-16 sm:w-12 ${
              hasDigit
                ? 'otp-slot-pop border-[#E91E63] shadow-[#E91E63]/15'
                : 'border-neutral-200 focus-within:border-[#E91E63] focus-within:ring-4 focus-within:ring-[#E91E63]/15'
            }`}
          >
            {/* Transparent interactive input on top */}
            <input
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              maxLength={1}
              disabled={disabled}
              value={hasDigit ? rawChar : ''}
              onChange={(e) => setDigitAt(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
              aria-label={`Chiffre ${idx + 1}`}
              className="absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-center text-transparent caret-[#E91E63] focus:outline-none"
            />

            {/* Slot machine vertical rolling wheel */}
            <div
              aria-hidden="true"
              className={`pointer-events-none flex w-full flex-col transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                hasDigit ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                height: `${DIGITS.length * 100}%`,
                transform: `translateY(-${digitNum * 10}%)`,
              }}
            >
              {DIGITS.map((d) => (
                <span
                  key={d}
                  className="flex h-[10%] w-full items-center justify-center font-serif text-2xl font-bold text-[#1C1412] sm:text-3xl"
                >
                  {d}
                </span>
              ))}
            </div>

            {/* Subtle top/bottom fade masks to sell the rolling drum look */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-2.5 bg-gradient-to-b from-white/85 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5 bg-gradient-to-t from-white/85 to-transparent"
            />
          </div>
        );
      })}
    </div>
  );
}
