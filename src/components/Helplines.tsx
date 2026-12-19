import { useCountry } from '../lib/country';

const LINES = {
  'United Kingdom': <>Call <a href="tel:159">159</a> to reach your bank, or Report Fraud on <a href="tel:03001232040">0300 123 2040</a>.</>,
  'United States': <>Call your bank, then report it to the FTC at <a href="https://reportfraud.ftc.gov" target="_blank" rel="noreferrer">reportfraud.ftc.gov</a>.</>,
  Canada: <>Call your bank, then the Canadian Anti-Fraud Centre on <a href="tel:18884958501">1-888-495-8501</a>.</>,
};

export function Helplines() {
  const country = useCountry();
  return (
    <>
      <p>Sent money? {country ? LINES[country as keyof typeof LINES] : 'Call your bank now using the number on your card, then tell your local police or fraud reporting service.'}</p>
      <p>Feeling unable to cope? <a href="https://findahelpline.com" target="_blank" rel="noreferrer">findahelpline.com</a> lists free helplines. In danger, call your emergency number.</p>
    </>
  );
}
