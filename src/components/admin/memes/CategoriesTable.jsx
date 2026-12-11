import { Trash2, Edit2, ToggleLeft, ToggleRight } from 'lucide-react';

export default function CategoriesTable({ categories, onDelete, onEdit, onToggleActive }) {
  return (
    <div className="ff-card rounded-2xl overflow-hidden">
      <div className="overflow-x-auto px-2">
        <table className="w-full text-[13px] text-left whitespace-nowrap">
          <thead>
            <tr className="border-b border-[var(--ff-border)]">
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Code
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Name
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Status
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Sort Order
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] font-medium">
                Created
              </th>
              <th className="px-4 py-2.5 text-xs text-[var(--ff-text-2)] text-right font-medium">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ff-border)] text-[var(--ff-text-2)] font-medium">
            {categories.length === 0 ? (
              <tr>
                <td colSpan="6" className="px-5 py-12 text-center text-[var(--ff-text-3)]">
                  No categories found
                </td>
              </tr>
            ) : (
              categories.map((category) => (
                <tr key={category.id} className="hover:bg-[var(--ff-hover)] transition-colors">
                  <td className="px-4 py-2.5">
                    <code className="text-sm font-mono bg-[var(--ff-sunken)] px-2 py-1 rounded text-[var(--ff-text-1)]">
                      {category.code}
                    </code>
                  </td>
                  <td className="px-4 py-2.5 text-[var(--ff-text-1)]">
                    {category.name}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex px-2.5 py-1 text-[11px] font-semibold rounded-full ${
                        category.isActive
                          ? 'bg-[var(--ff-profit-soft)] text-[var(--ff-profit)]'
                          : 'bg-[var(--ff-sunken)] text-[var(--ff-text-2)]'
                      }`}
                    >
                      {category.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                    {category.sortOrder}
                  </td>
                  <td className="px-4 py-2.5 text-[var(--ff-text-2)]">
                    {new Date(category.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => onToggleActive(category.id, !category.isActive)}
                        className="w-7 h-7 rounded-lg bg-[var(--ff-sunken)] hover:bg-[var(--ff-hover)] transition-colors flex items-center justify-center"
                        title={category.isActive ? 'Disable' : 'Enable'}
                        aria-label={category.isActive ? 'Disable' : 'Enable'}
                      >
                        {category.isActive ? (
                          <ToggleRight className="w-4 h-4 text-[var(--ff-profit)]" />
                        ) : (
                          <ToggleLeft className="w-4 h-4 text-[var(--ff-text-3)]" />
                        )}
                      </button>
                      <button
                        onClick={() => onEdit(category)}
                        className="w-7 h-7 rounded-lg bg-[var(--ff-primary-soft)] hover:bg-[var(--ff-primary-soft)] transition-colors flex items-center justify-center"
                        title="Edit"
                        aria-label="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-[var(--ff-link)]" />
                      </button>
                      <button
                        onClick={() => onDelete(category.id)}
                        className="w-7 h-7 rounded-lg bg-[var(--ff-loss-soft)] hover:bg-[var(--ff-loss-soft)] transition-colors flex items-center justify-center"
                        title="Delete"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[var(--ff-loss)]" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
