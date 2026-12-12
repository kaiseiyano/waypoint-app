import { createSignal } from 'solid-js';
import { Button } from '@/components/ui/button';

export default function Counter() {
  const [count, setCount] = createSignal(0);
  return (
    <Button type="button" onClick={() => setCount(value => value + 1)}>
      {`Clicks: ${count()}`}
    </Button>
  );
}
