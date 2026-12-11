import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { X } from 'lucide-react';
import * as yup from 'yup';

const editCategorySchema = yup.object().shape({
  name: yup.string().required('Name is required').min(1).max(100),
  sortOrder: yup.number().required('Sort order is required').min(0).integer(),
  isActive: yup.boolean().required(),
});

export default function EditCategoryDialog({ category, onSave, onCancel }) {
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm({
    resolver: yupResolver(editCategorySchema),
    defaultValues: {
      name: category.name,
      sortOrder: category.sortOrder,
      isActive: category.isActive
    }
  });

  const onSubmit = async (data) => {
    setSaving(true);
    try {
      await onSave(category.id, data);
    } catch (error) {
      // Error handled by parent
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--ff-surface)] rounded-2xl max-w-md w-full shadow-xl border border-[var(--ff-border)]">
        <div className="border-b border-[var(--ff-border)] px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-[var(--ff-text-1)]">Edit Category</h2>
          <button
            onClick={onCancel}
            className="text-[var(--ff-text-3)] hover:text-[var(--ff-text-2)] transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1.5 uppercase tracking-wide">
              Code
            </label>
            <input
              type="text"
              value={category.code}
              disabled
              className="w-full px-3 py-2 text-sm border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-[var(--ff-text-2)] rounded-lg cursor-not-allowed"
            />
            <p className="mt-1 text-xs text-[var(--ff-text-2)]">
              Code cannot be changed
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1.5 uppercase tracking-wide">
              Name <span className="text-[var(--ff-loss)]">*</span>
            </label>
            <input
              type="text"
              {...register('name')}
              placeholder="e.g., Joke"
              className="w-full px-3 py-2 text-sm border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-[var(--ff-text-1)] placeholder:text-[var(--ff-text-3)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-[var(--ff-loss)]">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ff-text-2)] mb-1.5 uppercase tracking-wide">
              Sort Order <span className="text-[var(--ff-loss)]">*</span>
            </label>
            <input
              type="number"
              {...register('sortOrder')}
              min="0"
              className="w-full px-3 py-2 text-sm border border-[var(--ff-border-control)] bg-[var(--ff-surface)] text-[var(--ff-text-1)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--ff-focus)]"
            />
            {errors.sortOrder && (
              <p className="mt-1 text-xs text-[var(--ff-loss)]">{errors.sortOrder.message}</p>
            )}
            <p className="mt-1 text-xs text-[var(--ff-text-2)]">
              Must be unique across all categories
            </p>
          </div>

          <div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                {...register('isActive')}
                className="w-4 h-4 text-[var(--ff-link)] border-[var(--ff-border-control)] rounded focus:ring-2 focus:ring-[var(--ff-focus)]"
              />
              <span className="text-sm font-medium text-[var(--ff-text-1)]">
                Active (visible to users)
              </span>
            </label>
            <p className="mt-1 ml-7 text-xs text-[var(--ff-text-2)]">
              Inactive categories won't appear in user dropdowns
            </p>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 px-4 py-2 bg-[var(--ff-border-strong)] text-[var(--ff-text-1)] rounded-lg hover:bg-[var(--ff-primary-pressed)] transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-[var(--ff-primary)] text-white rounded-lg hover:bg-[var(--ff-primary-pressed)] disabled:border-transparent disabled:bg-[var(--ff-disabled-fill)] disabled:text-[var(--ff-on-disabled)] transition-colors font-medium"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
