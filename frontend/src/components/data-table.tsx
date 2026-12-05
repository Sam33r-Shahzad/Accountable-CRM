import {
  type ColumnDef,
  createPaginatedRowModel,
  createSortedRowModel,
  type Row,
  type RowData,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { cn } from "cn";
import { ArrowDown, ArrowUp, Pencil, Search, Trash2 } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PAGE_SIZE = 50;

const features = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  columnMeta: {} as { number?: boolean },
});

export type Columns<T extends object> = ColumnDef<typeof features, T, unknown>[];

const words = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** Numbers by size and text alphabetically. */
function compare<T extends RowData>(a: Row<typeof features, T>, b: Row<typeof features, T>, column: string) {
  const [x, y] = [a.getValue(column), b.getValue(column)];
  return typeof x === "number" && typeof y === "number" ? x - y : words.compare(String(x), String(y));
}

/** The search, sorting, filters and page number, kept in the web address so they're still there on coming back. */
export function useTableAddress() {
  const [params, setParams] = useSearchParams();
  return {
    all: params.toString(),
    get: (name: string) => params.get(name) ?? "",
    set(name: string, value: string) {
      const next = new URLSearchParams(params);
      if (name !== "page") next.delete("page");
      if (value) next.set(name, value);
      else next.delete(name);
      setParams(next, { replace: true });
    },
  };
}

export function DataTable<T extends { id: number; name: string }>({
  rows,
  columns,
  searchText,
  kind,
  defaultSort = "name",
  filter,
  empty,
  onEdit,
  onDelete,
}: {
  rows: T[];
  columns: Columns<T>;
  /** The parts of a row the search covers. Must not change between renders. */
  searchText: (row: T) => (string | null)[];
  /** What the records are called, such as "deals". */
  kind: string;
  defaultSort?: string;
  /** A filter that works together with the search. `keep` must change only when the filter's setting does. */
  filter?: { keep: (row: T) => boolean; control: ReactNode };
  /** What to do next, when there are no records at all. */
  empty: string;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
}) {
  const address = useTableAddress();
  const search = address.get("search");
  const sort = address.get("sort") || defaultSort;
  const page = Number(address.get("page")) || 1;

  const keep = filter?.keep;
  const found = useMemo(() => {
    const wanted = search.toLowerCase().split(/\s+/);
    return rows.filter((row) => {
      const text = searchText(row).join("\n").toLowerCase();
      return wanted.every((word) => text.includes(word)) && (!keep || keep(row));
    });
  }, [rows, searchText, search, keep]);

  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const pageIndex = Math.min(page, pages) - 1;
  const table = useTable({
    features,
    data: found,
    columns,
    defaultColumn: { sortFn: compare, sortUndefined: "last" },
    getRowId: (row) => String(row.id),
    autoResetPageIndex: false,
    state: {
      sorting: [{ id: sort.replace("-", ""), desc: sort.startsWith("-") }],
      pagination: { pageIndex, pageSize: PAGE_SIZE },
    },
  });

  return (
    <section className="rounded-2xl bg-white pt-5 pb-3">
      <div className="flex items-center gap-4 px-6 pb-4">
        <div className="relative w-80">
          <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label={`Search ${kind}`}
            placeholder={`Search ${kind}`}
            className="pl-9"
            value={search}
            onChange={(event) => address.set("search", event.target.value)}
          />
        </div>
        {filter?.control}
        <p role="status" className="ml-auto text-muted-foreground">
          {found.length < rows.length && `${found.length.toLocaleString("en-US")} of `}
          {rows.length.toLocaleString("en-US")} {kind}
        </p>
      </div>
      <table className="w-full">
        <thead>
          <tr>
            {table.getHeaderGroups()[0].headers.map(({ id, column }) => {
              const order = sort === id ? "ascending" : sort === `-${id}` ? "descending" : undefined;
              const Arrow = order === "descending" ? ArrowDown : ArrowUp;
              return (
                <th key={id} scope="col" aria-sort={order} className="px-2 py-1 text-left font-medium first:pl-6 has-[.number]:text-right">
                  <button
                    type="button"
                    className={cn(
                      "-mx-1 inline-flex items-center gap-1 rounded-md px-1 py-1 whitespace-nowrap text-muted-foreground hover:text-midnight",
                      order && "text-midnight",
                      column.columnDef.meta?.number && "number flex-row-reverse",
                    )}
                    onClick={() => address.set("sort", order === "ascending" ? `-${id}` : id)}
                  >
                    {String(column.columnDef.header)}
                    <Arrow className={cn("size-3.5", !order && "invisible")} aria-hidden />
                  </button>
                </th>
              );
            })}
            <th className="pr-6">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="border-t border-grid hover:bg-page/60">
              {row.getAllCells().map((cell) => (
                <td key={cell.id} className={cn("px-2 py-2 first:pl-6", cell.column.columnDef.meta?.number && "text-right")}>
                  <table.FlexRender cell={cell} />
                </td>
              ))}
              <td className="w-0 py-1 pr-4 whitespace-nowrap text-muted-foreground">
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${row.original.name}`} onClick={() => onEdit(row.original)}>
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${row.original.name}`} onClick={() => onDelete(row.original)}>
                  <Trash2 />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!found.length && (
        <p className="px-6 py-8 text-center text-muted-foreground">
          {rows.length ? "Nothing matches. Try a shorter search or another filter." : empty}
        </p>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-end gap-3 px-6 pt-3">
          <Button variant="secondary" size="sm" disabled={pageIndex === 0} onClick={() => address.set("page", String(pageIndex))}>
            Previous
          </Button>
          Page {pageIndex + 1} of {pages}
          <Button
            variant="secondary"
            size="sm"
            disabled={pageIndex === pages - 1}
            onClick={() => address.set("page", String(pageIndex + 2))}
          >
            Next
          </Button>
        </nav>
      )}
    </section>
  );
}
