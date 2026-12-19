import { Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LogoIcon } from './components/Logo';
import { CaseDetail, Cases } from './pages/Cases';
import { Check } from './pages/Check';
import { AfterLoss, Help, Learn } from './pages/Guides';
import { Privacy, Terms } from './pages/Legal';
import { Home } from './pages/Home';
import { Result } from './pages/Result';
import { Settings, SignIn, Trusted } from './pages/Account';
import { Shared } from './pages/Shared';

const NotFound = () => (
  <div className="centre">
    <LogoIcon size={48} label="Second Look" />
    <h1>I could not find that page</h1>
    <Link to="/">Go to Home</Link>
  </div>
);

export function App() {
  return (
    <Routes>
      <Route path="/shared/:token" element={<Shared />} />
      <Route path="*" element={
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/check" element={<Check />} />
            <Route path="/result" element={<Result />} />
            <Route path="/cases" element={<Cases />} />
            <Route path="/cases/:id" element={<CaseDetail />} />
            <Route path="/trusted" element={<Trusted />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/help" element={<Help />} />
            <Route path="/after-loss" element={<AfterLoss />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/sign-in" element={<SignIn />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      } />
    </Routes>
  );
}
