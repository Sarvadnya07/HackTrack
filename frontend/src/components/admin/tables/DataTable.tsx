import * as React from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChevronDown, Search } from "lucide-react";

export interface DataRow {
  id?: string | number;
  [key: string]: React.ReactNode;
}

interface Column {
  key: string;
  label: string;
  render?: (row: DataRow) => React.ReactNode;
}

interface DataTableProps {
  columns: Column[];
  data: DataRow[];
  searchable?: boolean;
}

export function DataTable({ columns, data, searchable = true }: DataTableProps) {
  return (
    <div className="space-y-4">
      {searchable && (
        <div className="flex items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
            <input 
              type="text" 
              placeholder="Filter records..."
              className="w-full bg-[#161F33] border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#4F8CFF]/50"
            />
          </div>
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-[#161F33] overflow-hidden">
        <Table>
          <TableHeader className="bg-[#121826] border-b border-white/10">
            <TableRow className="hover:bg-transparent">
              {columns.map((col) => (
                <TableHead key={col.key} className="h-10 text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  <div className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors">
                    {col.label}
                    <ChevronDown className="h-3 w-3 opacity-50" />
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row, i) => (
              <TableRow key={row.id ?? i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                {columns.map((col) => (
                  <TableCell key={col.key} className="py-3 text-sm text-[#F8FAFC]">
                    {col.render ? col.render(row) : row[col.key]}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {data.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-[#94A3B8]">
                  No results found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      
      <div className="flex items-center justify-between text-xs text-[#94A3B8] px-1">
        <span>Showing {data.length} records</span>
        <div className="flex gap-2">
          <button className="hover:text-white">Previous</button>
          <button className="hover:text-white">Next</button>
        </div>
      </div>
    </div>
  );
}
