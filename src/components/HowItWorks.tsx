const STEPS = [
  { n: "1", title: "Choose your product", text: "Pick what you need and set the size, material and finish." },
  { n: "2", title: "Upload your artwork", text: "Send print ready files, or let our team design it for you." },
  { n: "3", title: "Approve your proof", text: "We share a proof so you see exactly what will print." },
  { n: "4", title: "We print and deliver", text: "Same day options in Nairobi, delivery to all 47 counties." },
];

export function HowItWorks() {
  return (
    <section className="container mx-auto px-4 py-10">
      <div className="mb-6 text-center">
        <h2 className="text-2xl font-bold sm:text-3xl">How it works</h2>
        <p className="mt-2 text-sm text-muted-foreground">From artwork to delivery in four simple steps.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s) => (
          <div key={s.n} className="relative rounded-2xl border bg-card p-6 text-center transition-shadow hover:shadow-md">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
              {s.n}
            </div>
            <h3 className="mb-1 font-semibold">{s.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
