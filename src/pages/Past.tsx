// One result from the history on this device.
import { useNavigate, useParams } from 'react-router-dom';
import { historyTitle } from '../components/Layout';
import { ResultCard } from '../components/ResultCard';
import { Button, ButtonLink, Empty, PageHeader } from '../components/ui';
import { removeHistory, useHistory } from '../lib/history';
import { emptyDraft, useApp } from '../lib/state';

export function Past() {
  const { id } = useParams();
  const { reset } = useApp();
  const navigate = useNavigate();
  const item = useHistory().find((x) => x.id === id);
  if (!item) {
    return (
      <Empty>
        <h1>That check is not on this device</h1>
        <ButtonLink to="/check">New check</ButtonLink>
      </Empty>
    );
  }
  const input = { ...emptyDraft(), about: { name: item.name }, platform: item.platform };
  return (
    <div className="stack-lg">
      <PageHeader title={historyTitle(item)}>Kept on this device. The conversation itself was not saved.</PageHeader>
      <ResultCard past result={item.result} input={input} onAnother={() => { reset(); navigate('/check'); }} />
      <Button variant="secondary" onClick={() => { removeHistory(item.id); navigate('/check'); }}>Delete this check</Button>
    </div>
  );
}
