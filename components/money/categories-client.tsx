"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Check,
  Loader2,
  Pencil,
  Plus,
  Tags,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyNav } from "./money-nav";
import { CategoryIcon } from "./category-badge";
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
} from "@/lib/finance/category-styles";
import { cn } from "@/lib/utils";
import type { CategoryDTO } from "@/types/money";
import type { TransactionType } from "@prisma/client";

interface CategoriesClientProps {
  initialCategories: CategoryDTO[];
}

export function CategoriesClient({ initialCategories }: CategoriesClientProps) {
  const router = useRouter();
  const [categories, setCategories] =
    useState<CategoryDTO[]>(initialCategories);
  const [tab, setTab] = useState<TransactionType>("EXPENSE");
  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryDTO | null>(null);

  const [name, setName] = useState("");
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [icon, setIcon] = useState<string>("Tag");
  const [color, setColor] = useState<string>(CATEGORY_COLOR_OPTIONS[0]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function refreshCategories() {
    const res = await fetch("/api/money/categories?includeArchived=true", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { categories: CategoryDTO[] };
      setCategories(data.categories);
    }
    router.refresh();
  }

  function openCreate() {
    setEditingCat(null);
    setName("");
    setType(tab);
    setIcon(tab === "INCOME" ? "Wallet" : "Tag");
    setColor(tab === "INCOME" ? "#55D99A" : "#80ABF5");
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(cat: CategoryDTO) {
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setIcon(cat.icon);
    setColor(cat.color);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError("Category name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingCat
        ? `/api/money/categories/${editingCat.id}`
        : "/api/money/categories";
      const method = editingCat ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(
          editingCat
            ? { name: name.trim(), icon, color }
            : { name: name.trim(), type, icon, color }
        ),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Failed to save category.");
        return;
      }

      setDialogOpen(false);
      await refreshCategories();
    } catch {
      setFormError("Network error while saving category.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchiveToggle(cat: CategoryDTO) {
    setBusyId(cat.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ isArchived: !cat.isArchived }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to update category.");
        return;
      }
      await refreshCategories();
    } catch {
      setErrorMsg("Network error while updating category.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/categories/${deleteTarget.id}`, {
        method: "DELETE",
        cache: "no-store",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to delete category.");
        return;
      }
      setDeleteTarget(null);
      await refreshCategories();
    } catch {
      setErrorMsg("Network error while deleting category.");
    } finally {
      setDeleting(false);
    }
  }

  const visible = categories.filter(
    (c) => c.type === tab && (showArchived ? true : !c.isArchived)
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E7EDF8]">
            Financial Categories
          </h1>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            Organize where your money goes and comes from.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button
            type="button"
            onClick={openCreate}
            className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
          >
            <Plus className="h-4 w-4" />
            New Category
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as TransactionType)}
        >
          <TabsList>
            <TabsTrigger value="EXPENSE">
              Money Spent (
              {
                categories.filter((c) => c.type === "EXPENSE" && !c.isArchived)
                  .length
              }
              )
            </TabsTrigger>
            <TabsTrigger value="INCOME">
              Money Received (
              {
                categories.filter((c) => c.type === "INCOME" && !c.isArchived)
                  .length
              }
              )
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2 text-sm text-[#9AA8BE]">
          <Switch
            checked={showArchived}
            onCheckedChange={setShowArchived}
            aria-label="Show archived categories"
          />
          <span>Show archived</span>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#F08080]/40 bg-[#F08080]/10 px-4 py-2.5 text-sm text-[#F08080]">
          {errorMsg}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#26344A] bg-[#0A101C] px-6 py-12 text-center">
          <Tags className="h-10 w-10 text-[#9AA8BE]" />
          <p className="mt-3 text-base font-medium text-[#E7EDF8]">
            No categories in this view
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visible.map((cat) => {
            const isFallback =
              cat.isDefault &&
              (cat.name === "Other" || cat.name === "Other Income");
            const busy = busyId === cat.id;

            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#26344A] bg-[#142033] p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CategoryIcon
                    icon={cat.icon}
                    color={cat.color}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-[#E7EDF8]">
                        {cat.name}
                      </span>
                      {cat.isArchived && (
                        <Badge variant="warning" className="text-[10px]">
                          Archived
                        </Badge>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9AA8BE]">
                      <span>
                        {cat.transactionCount}{" "}
                        {cat.transactionCount === 1
                          ? "transaction"
                          : "transactions"}
                      </span>
                      {cat.transactionCount > 0 && (
                        <Link
                          href={`/money/transactions?categoryId=${cat.id}`}
                          className="inline-flex items-center gap-0.5 font-medium text-[#A9C9FF] hover:underline"
                        >
                          View <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    onClick={() => openEdit(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="h-8 w-8 text-[#9AA8BE] hover:text-[#E7EDF8]"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>

                  {!isFallback && (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={busy}
                        onClick={() => void handleArchiveToggle(cat)}
                        aria-label={
                          cat.isArchived
                            ? `Restore ${cat.name}`
                            : `Archive ${cat.name}`
                        }
                        title={cat.isArchived ? "Restore" : "Archive"}
                        className="h-8 w-8 text-[#9AA8BE] hover:text-[#E7EDF8]"
                      >
                        {cat.isArchived ? (
                          <ArchiveRestore className="h-4 w-4" />
                        ) : (
                          <Archive className="h-4 w-4" />
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={busy}
                        onClick={() => setDeleteTarget(cat)}
                        aria-label={`Delete ${cat.name}`}
                        className="h-8 w-8 text-[#9AA8BE] hover:text-[#F08080]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#26344A] bg-[#0A101C]">
          <DialogHeader>
            <DialogTitle className="text-[#E7EDF8]">
              {editingCat ? "Edit Category" : "New Category"}
            </DialogTitle>
            <DialogDescription className="text-[#9AA8BE]">
              Choose a clear name, icon, and colour.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-[#F08080]/40 bg-[#F08080]/10 px-3 py-2 text-sm text-[#F08080]">
                {formError}
              </div>
            )}

            <div className="flex items-center gap-3 rounded-xl border border-[#26344A] bg-[#142033] p-3">
              <CategoryIcon icon={icon} color={color} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#E7EDF8]">
                  {name.trim() || "Category preview"}
                </p>
                <p className="text-xs text-[#9AA8BE]">
                  {type === "EXPENSE" ? "Money Spent" : "Money Received"}
                </p>
              </div>
            </div>

            {!editingCat && (
              <div className="grid grid-cols-2 gap-2">
                {(["EXPENSE", "INCOME"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={cn(
                      "rounded-xl border py-2 text-sm font-semibold transition-colors",
                      type === t
                        ? "border-[#A9C9FF] bg-[#1C2A40] text-[#E7EDF8]"
                        : "border-[#26344A] bg-[#142033] text-[#9AA8BE]"
                    )}
                  >
                    {t === "EXPENSE" ? "Money Spent" : "Money Received"}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cat-name" className="text-[#E7EDF8]">
                Category Name
              </Label>
              <Input
                id="cat-name"
                placeholder="e.g., Coffee, Freelance, Rent"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={60}
                className="border-[#26344A] bg-[#142033]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-[#9AA8BE]">Icon</Label>
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
                {CATEGORY_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setIcon(opt)}
                    aria-label={`Icon ${opt}`}
                    className={cn(
                      "flex items-center justify-center rounded-xl border p-1.5 transition-colors",
                      icon === opt
                        ? "border-[#A9C9FF] bg-[#1C2A40]"
                        : "border-[#26344A] bg-[#142033]/50 hover:border-[#80ABF5]/50"
                    )}
                  >
                    <CategoryIcon icon={opt} color={color} size="sm" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-[#9AA8BE]">Colour</Label>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_COLOR_OPTIONS.map((c) => {
                  const selected = c.toUpperCase() === color.toUpperCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Select colour ${c}`}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform",
                        selected
                          ? "scale-110 border-white"
                          : "border-transparent opacity-80 hover:opacity-100"
                      )}
                      style={{ backgroundColor: c }}
                    >
                      {selected && (
                        <Check className="h-4 w-4 stroke-[3] text-[#05060B]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingCat ? "Save Changes" : "Create Category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="border-[#26344A] bg-[#0A101C]">
          <DialogHeader>
            <DialogTitle className="text-[#E7EDF8]">Delete Category</DialogTitle>
            <DialogDescription className="text-[#9AA8BE]">
              {deleteTarget && deleteTarget.transactionCount > 0
                ? `Delete "${deleteTarget.name}"? Its ${deleteTarget.transactionCount} transaction(s) will be moved safely to "Other" / "Other Income".`
                : `Are you sure you want to delete "${deleteTarget?.name}"?`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete Category
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
