'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api, type Product } from '@/lib/api';
import { formatUtc } from '@/lib/format';
import { productSchema, validate, type FieldErrors } from '@/lib/validation';
import { FieldError, invalidProps } from './field-error';

interface Props {
  user: { username: string };
  product?: Product;
}

export function ProductForm({ user, product }: Props) {
  const router = useRouter();
  const [categories, setCategories] = useState<string[]>([]);
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [categoryCode, setCategoryCode] = useState(product?.categoryCode ?? '');
  const [subCategoryCode, setSubCategoryCode] = useState(product?.subCategoryCode ?? '');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.categories().then((list) => setCategories(list.map((c) => c.code)), (e) => setError(e.message));
  }, []);

  // HU-E3: la SubCategoría se elige solo entre las de la Categoría seleccionada.
  useEffect(() => {
    if (!categoryCode) return;
    let active = true;
    api.subcategories(categoryCode).then(
      (list) => active && setSubcategories(list.map((s) => s.code)),
      (e) => active && setError(e.message),
    );
    return () => {
      active = false;
    };
  }, [categoryCode]);

  // Auditoría tal como se ve en pantalla; la API la ignora y registra la suya.
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const audit = {
    dateAdded: product?.dateAdded ?? now,
    addedBy: product?.addedBy ?? user.username,
    updatedDate: now,
    modifiedBy: user.username,
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = validate(productSchema, {
      upcCode: String(form.get('upcCode') ?? ''),
      upcDescription: String(form.get('upcDescription') ?? ''),
      categoryCode,
      subCategoryCode,
    });
    setError('');
    if ('errors' in result) {
      setFieldErrors(result.errors);
      const first = Object.keys(result.errors)[0];
      (formElement.elements.namedItem(first) as HTMLElement | null)?.focus();
      return;
    }
    setFieldErrors({});
    const input = result.data;
    setSaving(true);
    try {
      // Aviso rápido de duplicado (lo pide el PDF). La garantía real es el unique de la BD: la API responde 409.
      const all = await api.products();
      if (all.some((p) => p.upcCode === input.upcCode && p.id !== product?.id)) {
        setError(`El código UPC ${input.upcCode} ya existe en el catálogo.`);
        return;
      }
      if (product) await api.updateProduct(product.id, input, audit);
      else await api.createProduct(input, audit);
      router.push(`/products?saved=${encodeURIComponent(input.upcCode)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4">
      <label className="flex flex-col gap-1 text-sm">
        UpcCode *
        <input
          name="upcCode"
          defaultValue={product?.upcCode}
          inputMode="numeric"
          className="input font-mono"
          {...invalidProps('upcCode', fieldErrors.upcCode)}
        />
        <FieldError name="upcCode" message={fieldErrors.upcCode} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        UpcDescription
        <input
          name="upcDescription"
          maxLength={255}
          defaultValue={product?.upcDescription ?? ''}
          className="input"
          {...invalidProps('upcDescription', fieldErrors.upcDescription)}
        />
        <FieldError name="upcDescription" message={fieldErrors.upcDescription} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Categoría *
        <select
          name="categoryCode"
          value={categoryCode}
          onChange={(e) => {
            // Misma categoría: el efecto no se vuelve a ejecutar y la lista vaciada quedaría vacía.
            if (e.target.value === categoryCode) return;
            setCategoryCode(e.target.value);
            setSubCategoryCode('');
            setSubcategories([]);
          }}
          className="input"
          {...invalidProps('categoryCode', fieldErrors.categoryCode)}
        >
          <option value="">Selecciona una Categoría</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <FieldError name="categoryCode" message={fieldErrors.categoryCode} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        SubCategoría *
        <select
          name="subCategoryCode"
          disabled={!categoryCode}
          value={subCategoryCode}
          onChange={(e) => setSubCategoryCode(e.target.value)}
          className="input"
          {...invalidProps('subCategoryCode', fieldErrors.subCategoryCode)}
        >
          <option value="">{categoryCode ? 'Selecciona una SubCategoría' : 'Primero elige la Categoría'}</option>
          {subcategories.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <FieldError name="subCategoryCode" message={fieldErrors.subCategoryCode} />
      </label>

      <fieldset className="grid grid-cols-2 gap-3 rounded border border-slate-200 p-3 text-sm text-slate-600">
        <legend className="px-1">Auditoría (la registra el servidor)</legend>
        <span>DateAdded: {formatUtc(audit.dateAdded)}</span>
        <span>AddedBy: {audit.addedBy}</span>
        <span>UpdatedDate: {formatUtc(audit.updatedDate)}</span>
        <span>ModifiedBy: {audit.modifiedBy}</span>
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-secondary">
          Cancelar
        </button>
      </div>
    </form>
  );
}
