export function FranjaCifras({
  cifras,
}: {
  cifras: { id: number; valor: string; etiqueta: string }[];
}) {
  if (cifras.length === 0) return null;
  return (
    <section aria-label="La liga en cifras" className="py-16">
      <dl className="contenedor grid grid-cols-2 gap-x-6 gap-y-10 text-center md:grid-flow-col md:auto-cols-fr md:grid-cols-none">
        {cifras.map((c) => (
          <div key={c.id} className="flex flex-col-reverse justify-end gap-2">
            <dt className="text-sm font-semibold text-texto">{c.etiqueta}</dt>
            <dd className="t-cifra">{c.valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
