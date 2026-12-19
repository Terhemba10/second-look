import { Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ButtonLink, Empty } from './components/ui';
import { CaseDetail, Cases } from './pages/Cases';
import { Chat } from './pages/Chat';
import { Past } from './pages/Past';
import { AfterLoss, Help, Learn } from './pages/Guides';
import { Privacy, Terms } from './pages/Legal';
import { Home } from './pages/Home';
import { Settings, SignIn, Trusted } from './pages/Account';
import { Shared } from './pages/Shared';

const NotFound = () => (
  <Empty>
    <h1>I could not find that page</h1>
    <ButtonLink to="/">Go to Home</ButtonLink>
  </Empty>
);

/** First-time visitors get the landing page; returning users go straight to the chat. */
const returning = () => {
  try { return localStorage.getItem('sl-seen') === 'yes' && !window.location.search; } catch { return false; }
};

export function App() {
  const { pathname } = useLocation();
  const chat = pathname === '/check' || pathname === '/result' || (pathname === '/' && returning());
  return (
    <Routes>
      <Route path="/shared/:token" element={<Shared />} />
      <Route path="*" element={
        <Layout chat={chat}>
          <Routes>
            <Route path="/" element={chat ? <Chat /> : <Home />} />
            <Route path="/about" element={<Home />} />
            <Route path="/check" element={<Chat />} />
            <Route path="/result" element={<Chat />} />
            <Route path="/history/:id" element={<Past />} />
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
