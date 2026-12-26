import { useCallback, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  useNodesState,
  useEdgesState,
  NodeChange,
  Connection,
  addEdge,
  BackgroundVariant,
  NodeProps,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useProjectStore } from '@/stores/ProjectProvider';
import { BookPage } from '@/types/project';
import { Plus, Home, Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const categoryColors: Record<string, string> = {
  normal: 'border-border',
  ending: 'border-success',
  death: 'border-destructive',
  checkpoint: 'border-warning',
};

function PageNode({ data, selected }: NodeProps) {
  const page = data.page as BookPage;
  const isFirst = data.isFirst as boolean;

  return (
    <div className={cn(
      "w-[200px] rounded-lg border-2 bg-card shadow-lg transition-all cursor-pointer",
      categoryColors[page.category] || categoryColors.normal,
      selected && "ring-2 ring-primary ring-offset-2 ring-offset-background",
    )}>
      <Handle type="target" position={Position.Top} className="!bg-primary !w-2 !h-2" />

      <div className="p-3">
        <div className="flex items-center gap-1.5 mb-1.5">
          {isFirst && <Home className="h-3 w-3 text-primary" />}
          {page.isEnding && <Flag className="h-3 w-3 text-ending" />}
          <span className="text-[10px] font-mono text-muted-foreground">#{page.number}</span>
          <span className="text-xs font-semibold truncate flex-1">{page.title}</span>
        </div>
        {page.content && (
          <p className="text-[10px] text-muted-foreground line-clamp-3 leading-relaxed">
            {page.content.slice(0, 120)}
          </p>
        )}
        {page.choices.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {page.choices.map(c => (
              <span key={c.id} className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary truncate max-w-full">
                {c.text || '...'}
              </span>
            ))}
          </div>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-accent !w-2 !h-2" />
    </div>
  );
}

const nodeTypes = { pageNode: PageNode };

export function MapView() {
  const { currentProject, selectPage, addPage, updatePagePosition, updateChoice, selectedPageId } = useProjectStore();

  const { initialNodes, initialEdges } = useMemo(() => {
    if (!currentProject) return { initialNodes: [], initialEdges: [] };

    const nodes: Node[] = currentProject.pages.map((page, i) => ({
      id: page.id,
      type: 'pageNode',
      position: page.position,
      data: { page, isFirst: i === 0 },
      selected: page.id === selectedPageId,
    }));

    const edges: Edge[] = [];
    currentProject.pages.forEach(page => {
      page.choices.forEach(choice => {
        if (choice.targetPageId) {
          edges.push({
            id: `${page.id}-${choice.id}`,
            source: page.id,
            target: choice.targetPageId,
            label: choice.text?.slice(0, 30) || '',
            type: 'smoothstep',
            style: { stroke: 'hsl(258, 65%, 58%)', strokeWidth: 2 },
            labelStyle: { fill: 'hsl(220, 20%, 70%)', fontSize: 10 },
            labelBgStyle: { fill: 'hsl(230, 18%, 13%)', fillOpacity: 0.9 },
            labelBgPadding: [6, 3] as [number, number],
            labelBgBorderRadius: 4,
          });
        }
      });
    });

    return { initialNodes: nodes, initialEdges: edges };
  }, [currentProject, selectedPageId]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync when project changes
  useMemo(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges]);

  const handleNodesChange = useCallback((changes: NodeChange[]) => {
    onNodesChange(changes);
    changes.forEach(change => {
      if (change.type === 'position' && change.position && !change.dragging) {
        updatePagePosition(change.id, change.position.x, change.position.y);
      }
    });
  }, [onNodesChange, updatePagePosition]);

  const onNodeDoubleClick = useCallback((_: React.MouseEvent, node: Node) => {
    selectPage(node.id);
  }, [selectPage]);

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    selectPage(node.id);
  }, [selectPage]);

  const handleAddPage = useCallback(() => {
    const x = 250 + Math.random() * 200;
    const y = (currentProject?.pages.length || 0) * 200 + 50;
    const page = addPage(x, y);
    selectPage(page.id);
  }, [addPage, selectPage, currentProject]);

  return (
    <div className="w-full h-full relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDoubleClick={onNodeDoubleClick}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.2}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="hsl(230, 14%, 18%)" />
        <Controls />
        <MiniMap
          nodeColor="hsl(258, 65%, 58%)"
          maskColor="hsl(230, 20%, 10%, 0.8)"
          style={{ width: 150, height: 100 }}
        />
      </ReactFlow>

      <Button
        onClick={handleAddPage}
        className="absolute bottom-6 right-6 rounded-full h-12 w-12 shadow-lg"
        size="icon"
      >
        <Plus className="h-5 w-5" />
      </Button>
    </div>
  );
}
