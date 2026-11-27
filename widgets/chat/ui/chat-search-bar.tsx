import { Search, X } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";

interface ChatSearchBarProps {
  query: string;
  /** Number of search hits, shown as "N found" */
  resultCount: number;
  onQueryChange: (query: string) => void;
  onClear: () => void;
}

/** In-chat search input row shown above the message list. */
export function ChatSearchBar({ query, resultCount, onQueryChange, onClear }: ChatSearchBarProps) {
  return (
    <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-muted/50">
      <Search className="h-4 w-4 text-muted-foreground shrink-0" />
      <Input
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Search in chat..."
        className="h-8 flex-1"
      />
      {query && (
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onClear}>
          <X className="h-4 w-4" />
        </Button>
      )}
      {resultCount > 0 && (
        <span className="text-xs text-muted-foreground whitespace-nowrap">{resultCount} found</span>
      )}
    </div>
  );
}
