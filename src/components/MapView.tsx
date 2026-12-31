import { memo, useCallback, useMemo, useEffect, useState, useRef } from 'react';
import {
  ReactFlow, MarkerType,
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  useNodesState,
  useEdgesState,
  NodeChange,
  Connection,
  ReactFlowProvider,
  useReactFlow, useStore,
  BackgroundVariant,
  NodeProps,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useSceneOverview } from '@/hooks/useSceneOverview';
import { choiceLabel } from '@/lib/edition';
import { pageReferences, outgoing } from '@/lib/sceneReferences';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Input } from '@/components/ui/input';
import { plainText, searchScenes } from '@/lib/sceneSearch';
import { arrangeScenes } from '@/lib/validation';
import { BookPage, Choice } from '@/types/project';
import { Plus, Home, Flag, Network } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const categoryColors: Record<string, string> = {
  normal: 'border-border',
  ending: 'border-blue-500 bg-blue-500/10',
  death: 'border-red-500 bg-red-500/10',
  checkpoint: 'border-amber-500 bg-amber-500/10',
};

function PageNode({ data, selected }: NodeProps) {
  const compact = useStore(state => state.transform[2] < 0.8);
  const page = data.page as BookPage;
  const excerpt = useMemo(() => plainText(page.content).slice(0, 120), [page.content]);
  const isFirst = data.isFirst as boolean;

  return (
    <div title={'#' + page.number + ' ' + page.title} className={cn(
      "scene-card w-[200px] rounded-lg border-2 bg-card shadow-md transition-all cursor-pointer",
      categoryColors[page.category] || categoryColors.normal,
      selected && "ring-2 ring-primary ring-offset-2 ring-offset-background",
    )}>
      {Object.values(Position).map(side => {
        const axis = side === Position.Top || side === Position.Bottom ? 'left' : 'top';
        return <span key={side}>
          <Handle id={side} type="target" position={side} title="Entrada" style={{[axis]:page.isEnding && !data.hasRefs?'50%':'35%'}} className="!bg-card !border-2 !border-foreground !w-3 !h-3" />
          {(!page.isEnding || !!data.hasRefs) && <Handle id={side} type="source" position={side} title="Salida · Arrastra a una entrada" style={{[axis]:'65%'}} className="!bg-foreground !w-3 !h-3" />}
        </span>;
      })}

      <div className="p-3">
        <div className="flex items-center gap-1.5 mb-1.5">
          {isFirst && <Home className="h-3 w-3 text-primary" />}
          {page.isEnding && <Flag className="h-3 w-3 fill-current" />}
          <span className={cn('font-mono text-muted-foreground', compact ? 'text-base' : 'text-xs')}>{page.unnumbered ? '§' : '#' + page.number}</span>
          <span className={cn('font-semibold flex-1', compact ? 'text-lg line-clamp-2 leading-tight' : 'text-sm truncate')}>{page.title}</span>
        </div>
        {page.zone && <div className="flex items-center gap-1 text-xs">
          <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: String(data.zoneColor) }} />
          <span className="truncate">{page.zone}</span>
        </div>}
        {page.category !== 'normal' && <p className="text-xs font-semibold">{page.category === 'ending' ? 'Final' : page.category === 'death' ? 'Muerte' : 'Checkpoint'}</p>}
        {compact && <p className="text-sm text-muted-foreground">{page.isEnding ? 'Fin' : page.choices.length + ' decisiones'}</p>}
        {!compact && page.content && (
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {excerpt}
          </p>
        )}
        {!compact && !page.isEnding && page.choices.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {page.choices.map(c => (
              <span key={c.id} className="text-[11px] px-1.5 py-0.5 rounded bg-primary/10 text-primary truncate max-w-full">
                {c.text || '…'}{!c.targetPageId && ' · Sin destino'}
              </span>
            ))}
          </div>
        )}
      </div>


    </div>
  );
}

const nodeTypes = { pageNode: PageNode };

export function MapView({ openEditor }: { openEditor: () => void }) {
  const overview = useSceneOverview();
  return <ReactFlowProvider><SceneMap {...overview} openEditor={openEditor} /></ReactFlowProvider>;
}

const SceneMap = memo(function SceneMap({ openEditor, pages, selectedPageId, actions }:
  ReturnType<typeof useSceneOverview> & { openEditor: () => void }) {
  const { setCenter, fitView, setViewport } = useReactFlow();
  const [arranging, setArranging] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const { updateCurrent, selectPage, addPage, updatePagePosition, addChoice } = actions;
  const [zone, setZone] = useState('');
  const [branch, setBranch] = useState('');
  const zones = useMemo(() => [...new Set(pages.map(page => page.zone).filter(Boolean))].sort(), [pages]);
  const activeBranch = pages.find(page => page.id === branch);
  const activeZone = zones.includes(zone) ? zone : '';
  const shown = useMemo(() => {
    if (activeZone) return pages.filter(page => page.zone === activeZone);
    if (!activeBranch) return pages;
    const byId = new Map(pages.map(page => [page.id, page]));
    const ids = new Set([activeBranch.id]);
    for (const id of ids) {
      const current = byId.get(id);
      if (current) for (const next of outgoing(current)) ids.add(next);
    }
    return pages.filter(page => ids.has(page.id));
  }, [pages, activeZone, activeBranch]);
  const resetFilter = () => { setZone(''); setBranch(''); };

  const [x,y,zoom] = useStore(state => state.transform);
  const width = useStore(state => state.width);
  const previous = useRef(selectedPageId);
  useEffect(() => {
    if (previous.current !== selectedPageId && selectedPageId && !shown.some(p => p.id === selectedPageId)) {
      setZone('');
      setBranch('');
    }
  }, [selectedPageId, shown]);
  useEffect(() => {
    if (previous.current !== selectedPageId) setFocusId(selectedPageId);
    previous.current = selectedPageId;
  }, [selectedPageId]);

  const { initialNodes, initialEdges } = useMemo(() => {
    const refs = new Map(shown.map(p => [p.id, [...new Set(pageReferences(p))]]));

    const targets = new Map(pages.map(page => [page.id, page]));
    const display = shown.map(page => page.choices.some(c => c.text.includes('{n}')) ? {
      ...page, choices: page.choices.map(c => ({ ...c, text: choiceLabel(c.text, targets.get(c.targetPageId)) })),
    } : page);
    const nodes: Node[] = display.map(page => ({
      id: page.id,
      type: 'pageNode',
      position: page.position,
      data: { page, isFirst: page === pages[0], hasRefs: refs.get(page.id).length > 0,
        zoneColor: 'hsl(' + (zones.indexOf(page.zone) * 137.5 % 360) + ' 64% 48%)' },
      selected: page.id === selectedPageId,
    }));

    const edges: Edge[] = [];
    const ids = new Map(shown.map(p => [p.id, p.position]));
    display.forEach(page => {
      const choices = page.isEnding ? [] : page.choices;
      const linked = new Set(choices.map(c => c.targetPageId));
      const links: Choice[] = refs.get(page.id).filter(id => !linked.has(id)).map((targetPageId, i) =>
        ({ id: 'ref-' + i, targetPageId, text: 'Referencia @' }));
      [...choices, ...links].forEach((choice, index) => {
        const inline = index >= choices.length;
        if (choice.targetPageId && ids.has(choice.targetPageId)) {
          const pos = ids.get(choice.targetPageId);
          const dx = pos.x - page.position.x, dy = pos.y - page.position.y;
          const horizontal = Math.abs(dx) > Math.abs(dy) * 1.5;
          edges.push({
            sourceHandle: choice.fromSide ?? (horizontal ? dx > 0 ? 'right':'left' : dy >= 0 ? 'bottom':'top'),
            targetHandle: choice.toSide ?? (horizontal ? dx > 0 ? 'left':'right' : dy >= 0 ? 'top':'bottom'),
            id: JSON.stringify([page.id, inline, choice.id]),
            source: page.id,
            target: choice.targetPageId,
            label: page.id === selectedPageId ? choice.text.slice(0, 30) : '',
            type: 'smoothstep',
            markerEnd: { type: MarkerType.ArrowClosed, color: 'hsl(var(--primary))' },
            zIndex: page.id === selectedPageId ? 2 : 0,
            style: { strokeDasharray: inline ? '6 4' : undefined, stroke: 'hsl(var(--primary))', strokeWidth: page.id === selectedPageId ? 3 : 1.6 },
            labelStyle: { fill: 'hsl(var(--foreground))', fontSize: 10 },
            labelBgStyle: { fill: 'hsl(var(--card))', fillOpacity: 0.9 },
            labelBgPadding: [6, 3] as [number, number],
            labelBgBorderRadius: 4,
          });
        }
      });
    });

    return { initialNodes: nodes, initialEdges: edges };
  }, [shown, pages, zones, selectedPageId]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    // Retain React Flow's measured nodes and edge identities after an excerpt changes.
    setNodes(previous => {
      const byId = new Map(previous.map(node => [node.id, node]));
      return initialNodes.map(node => {
        const old = byId.get(node.id);
        return old && old.data.page === node.data.page && old.selected === node.selected
          && old.data.isFirst === node.data.isFirst && old.data.zoneColor === node.data.zoneColor ? old : node;
      });
    });
    setEdges(previous => {
      const unchanged = previous.length === initialEdges.length && previous.every((edge, i) => {
        const next = initialEdges[i];
        return edge.id === next.id && edge.target === next.target && edge.sourceHandle === next.sourceHandle
          && edge.targetHandle === next.targetHandle && edge.label === next.label && edge.zIndex === next.zIndex;
      });
      return unchanged ? previous : initialEdges;
    });
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  useEffect(() => {
    if (!arranging || nodes.length !== initialNodes.length || nodes.some((n, i) => n.id !== initialNodes[i]?.id || n.position.x !== initialNodes[i]?.position.x || n.position.y !== initialNodes[i]?.position.y)) return;
    const frame = requestAnimationFrame(() => {
      void fitView({ duration: 250, padding: 0.25, maxZoom: 1.15 });
      setArranging(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [arranging, nodes, initialNodes, fitView]);

  const lastWidth = useRef(0);
  const height = useStore(state=>state.height);
  const started=useRef(false);
  useEffect(()=>{
    if(started.current || !width || !height || !nodes.length)return;
    const node=nodes.find(n=>n.id===selectedPageId)??nodes[0];
    const scale=width<600?0.86:1;
    const frame=requestAnimationFrame(()=>{
      started.current=true;
      void setViewport({zoom:scale,x:width/2-(node.position.x+100)*scale,
        y:Math.min(height*.25,135)-node.position.y*scale});
    });
    return ()=>cancelAnimationFrame(frame);
  },[width,height,nodes,selectedPageId,setViewport]);
  useEffect(() => {
    if (width && lastWidth.current && width !== lastWidth.current) {
      void setViewport({x:x+(width-lastWidth.current)/2,y,zoom});
    }
    lastWidth.current = width;
  }, [width,x,y,zoom,setViewport]);
  const centers = nodes.map(n => (n.position.x+100)*zoom);
  const offset = width/2-x;
  const handleNodesChange = useCallback((changes: NodeChange[]) => {
    onNodesChange(changes);
    changes.forEach(change => {
      if (change.type === 'position' && change.position && !change.dragging) {
        updatePagePosition(change.id, change.position.x, change.position.y);
      }
    });
  }, [onNodesChange, updatePagePosition]);

  const connect = ({ source, target, sourceHandle, targetHandle }: Connection) => {
    const from = pages.find(page => page.id === source);
    const to = pages.find(page => page.id === target);
    if (!from || !to || from.isEnding || source === target) return;
    previous.current = source;
    selectPage(source);
    addChoice(source, to, {fromSide:sourceHandle as Position,toSide:targetHandle as Position});
  };

  const results = query.trim() ? searchScenes(pages, query) : [];
  const focusScene = (id: string) => {
    if (!shown.some(page => page.id === id)) resetFilter();
    selectPage(id);
    setQuery('');
    setFocusId(id);
  };

  useEffect(() => {
    if (!focusId) return;
    const node = nodes.find(node => node.id === focusId);
    if (!node) return;
    const frame = requestAnimationFrame(() => {
      void setCenter(node.position.x + 100, node.position.y + (node.measured?.height ?? 100) / 2,
        { duration: 250, zoom: 1 });
      setFocusId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [focusId, nodes, setCenter]);

  return (
    <div className="w-full h-full relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={(_, node) => { previous.current = node.id; selectPage(node.id); }}
        onNodeDoubleClick={(_, node) => { selectPage(node.id); openEditor(); }}
        onConnect={connect}
        isValidConnection={({ source, target }) => source !== target}
        deleteKeyCode={null}
        multiSelectionKeyCode={null}
        nodeTypes={nodeTypes}
        fitViewOptions={{ padding: 0.2, maxZoom: 1.15 }}
        minZoom={0.001}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="hsl(var(--border))" />
        <Controls style={{bottom:24}} />
        <div className="absolute left-3 top-16 z-[5] rounded bg-background/95 px-2 py-1 text-xs text-muted-foreground pointer-events-none">○ Entrada · ● Salida</div>
        <MiniMap
          pannable zoomable className={width < 560 ? "hidden" : ""} position="top-right"
          nodeColor="hsl(var(--primary))"
          maskColor="hsl(var(--surface) / 0.8)"
          style={{ width: 150, height: 100 }}
        />
      </ReactFlow>
      <input type="range" aria-label="Desplazar mapa horizontalmente" className="absolute bottom-1 left-[2%] w-[96%] z-10 accent-primary cursor-ew-resize"
        min={Math.min(offset,Math.min(...centers)-width/3)} max={Math.max(offset,Math.max(...centers)+width/3)}
        step="any" value={offset} onChange={e=>void setViewport({x:width/2-Number(e.target.value),y,zoom})} />

      <div className="absolute left-3 top-3 z-10 w-56 max-w-[60%] rounded-md bg-background shadow-md">
        <Input data-local-undo type="search" aria-label="Buscar en el mapa" placeholder="Buscar en el mapa…"
          value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && results.length) focusScene(results[0].id);
            if (event.key === 'Escape') setQuery('');
          }} />
        {query.trim() && <div className="max-h-52 overflow-auto p-1 text-sm">
          {!results.length && <p className="p-2 text-muted-foreground">Sin resultados</p>}
          {results.map(page => <button key={page.id} className="block w-full truncate rounded px-2 py-1 text-left hover:bg-muted"
            onClick={() => focusScene(page.id)}>#{page.number} {page.title}</button>)}
        </div>}
      </div>
      {pages.length > 1 && <Popover>
        <PopoverTrigger asChild>
          <Button size="sm" variant="outline" className="absolute left-3 top-24 z-10 shadow">
            {activeZone || activeBranch ? 'Filtro · ' + shown.length + ' de ' + pages.length : 'Filtrar mapa'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 space-y-3 text-sm">
          <p>La rama incluye todos los caminos desde la escena seleccionada.</p>
          <Button variant="outline" size="sm" disabled={!selectedPageId} onClick={() => {
            setZone(''); setBranch(selectedPageId); setArranging(true);
          }}>Ver rama desde #{pages.find(p => p.id === selectedPageId)?.number}</Button>
          {zones.length > 0 && <select className="w-full bg-background border p-2 rounded-md" aria-label="Zona del mapa" value={activeZone}
            onChange={e => { setBranch(''); setZone(e.target.value); setArranging(true); }}>
            <option value="">Todas las zonas</option>
            {zones.map(name => <option key={name}>{name}</option>)}
          </select>}
          <Button size="sm" onClick={() => { resetFilter(); setArranging(true); }}>Mostrar todo</Button>
        </PopoverContent>
      </Popover>}
      {nodes.length > 1 && !activeZone && !activeBranch && <Button variant="secondary" size="sm" className="absolute left-3 bottom-44 z-10 shadow gap-1.5"
        title="Organiza las escenas por distancia al inicio. Puedes deshacerlo."
        onClick={() => {
          updateCurrent(book => ({ ...book, pages: arrangeScenes(book.pages) }));
          setArranging(true);
        }}>
        <Network className="h-4 w-4" /> Ordenar mapa
      </Button>}
      <Button
        aria-label="Añadir escena"
        onClick={() => focusScene(addPage().id)}
        className="absolute bottom-6 right-6 z-10 rounded-full h-12 w-12 shadow-lg"
        size="icon"
      >
        <Plus className="h-5 w-5" />
      </Button>
    </div>
  );
});
