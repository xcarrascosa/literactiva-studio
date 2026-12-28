import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CoverEditor } from '@/components/CoverEditor';
import { createDefaultProject, type Project } from '@/types/project';

const { store } = vi.hoisted(() => ({ store: vi.fn() }));
vi.mock('@/stores/ProjectProvider', () => ({ useProjectStore: store }));

it('never assigns late cover uploads to a different project', async () => {
  const first = createDefaultProject('A', '', '', 'Aventura');
  const second = createDefaultProject('B', '', '', 'Aventura');
  let active = first;
  const updateCurrent = vi.fn((apply: (project: Project) => Project) => { active = apply(active); });
  store.mockImplementation(() => ({ currentProject:active, updateCurrent }));
  let finish: () => Promise<void>;
  vi.stubGlobal('FileReader', class {
    onload: (event: unknown) => Promise<void>;
    readAsDataURL() {
      finish = () => this.onload({target:{result:'data:image/png;base64,AA=='}});
    }
  });
  vi.stubGlobal('Image', class {
    width = 64;
    height = 64;
    onload: () => void;
    set src(url: string) { if (url) this.onload(); }
  });
  try {
    const { container, unmount } = render(<CoverEditor />);
    const file = new File(['cover'], 'cover.png', {type:'image/png'});
    fireEvent.change(container.querySelector('input[type=file]'), {target:{files:[file]}});
    unmount();
    active = second;
    await finish();
    expect(updateCurrent).toHaveBeenCalledOnce();
    expect(active).toBe(second);
    expect(active.cover.backgroundImage).toBeNull();
  } finally { vi.unstubAllGlobals(); }
});
