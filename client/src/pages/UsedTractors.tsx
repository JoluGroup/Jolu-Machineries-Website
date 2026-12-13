// src/pages/UsedTractors.tsx
import ResponsiveImage from "@/components/ResponsiveImage";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import React, { useState, useEffect} from "react";
import { phones, visible, waHref } from "@/config/business";
import RegistryLink from "@/components/RegistryLink";
import { shownSpecs } from "@/data/spec-verification";
import { USED_TRACTOR_ALT, USED_TRACTOR_HEADING, USED_TRACTOR_PHOTOS, usedTractor } from "@/data/used-tractor";

const UsedTractors = () => {
  const images = USED_TRACTOR_PHOTOS;
  // Specifications pass through the same verification gate as the catalogue; none are verified for this machine.
  const specs = shownSpecs(usedTractor);

  const [modalImg, setModalImg] = useState<string | null>(null);


  // Close modal on Escape key
  useEffect(() => {
    if (!modalImg) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalImg(null);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [modalImg]);

  return (
    <div className="bg-background text-foreground dark:bg-background dark:text-foreground">
      {/* Header */}
      <Header />

      <main id="main-content" tabIndex={-1}>
      {/* Hero Section */}
      <section className="relative hero-gradient">
        <ResponsiveImage sizes="100vw" priority
          src={images[0]}
          alt={USED_TRACTOR_ALT}
          className="w-full h-[400px] md:h-[600px] lg:h-[700px] object-cover rounded-b-2xl"
        />
        <div className="absolute inset-0 bg-black/40 flex flex-col justify-center items-center text-center text-white px-4">
          <h1 className="text-3xl md:text-5xl font-bold">
            {USED_TRACTOR_HEADING}
          </h1>
          <p className="mt-4 max-w-2xl">
            A slightly used Zoomlion tractor, supplied with a plough. Request a quote
            or chat with us on WhatsApp for details.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <Button
              size="lg"
              className="btn-quote"
              onClick={() => (window.location.href = "/quote")}
            >
              Request a Quote
            </Button>
            <RegistryLink
              href={waHref(visible(phones.primary))}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button
                size="lg"
                variant="outline"
                className="border-primary text-primary hover:bg-primary hover:text-white"
              >
                Chat on WhatsApp
              </Button>
            </RegistryLink>
          </div>
        </div>
      </section>

      {/* Gallery */}
      <section className="container mx-auto py-12 px-4">
        <h2 className="text-2xl font-bold mb-6 text-center">Photo Gallery</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {images.map((img, index) => (
            <div
              key={index}
              className="w-full aspect-[4/3] rounded-lg overflow-hidden hover:scale-105 transition-transform cursor-pointer"
              onClick={() => setModalImg(img)}
            >
              <ResponsiveImage sizes="(min-width: 768px) 25vw, 50vw"
                src={img}
                alt={`${USED_TRACTOR_ALT}, photo ${index + 1} of ${images.length}`}
                className="w-full h-full object-cover"
              />
            </div>
          ))}
        </div>

        {/*Modal*/}
        {modalImg && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50">
          <div className="relative w-full h-full flex items-center justify-center">
            <button
              className="absolute top-6 right-8 w-12 h-12 flex items-center justify-center rounded-full bg-white shadow-lg text-black text-4xl hover:bg-primary hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-primary z-10"
              onClick={() => setModalImg(null)}
              aria-label="Close"
            >
              &times;
            </button>
            <ResponsiveImage sizes="100vw"
              src={modalImg}
              alt={`${USED_TRACTOR_ALT}, enlarged photo`}
              className="w-full h-full object-contain"
            />
          </div>
        </div>
        )}

      </section>

      {/* Details: nothing about this machine's model or specification is published until it is verified (RB-11). */}
      <section className="bg-muted dark:bg-muted-foreground py-12 px-4">
        <h2 className="text-2xl font-bold mb-6 text-center">About this tractor</h2>
        <div className="max-w-2xl mx-auto space-y-4 text-center">
          <p>A slightly used Zoomlion tractor supplied with a plough, as shown in the photographs above.</p>
          {specs.keySpecs.length > 0 && (
            <ul className="space-y-1">
              {specs.keySpecs.map((k) => (
                <li key={k.label}><strong>{k.label}</strong>: {k.value}</li>
              ))}
            </ul>
          )}
          {specs.specTable && (
            <div className="overflow-x-auto">
              <table className="table-auto mx-auto border-collapse border border-border">
                <thead>
                  <tr className="bg-primary text-primary-foreground">
                    {specs.specTable.headers.map((h) => (<th key={h} className="px-4 py-2">{h}</th>))}
                  </tr>
                </thead>
                <tbody>
                  {specs.specTable.rows.map((row) => (
                    <tr key={row[0]}>{row.map((cell, j) => (<td key={j} className="border px-4 py-2">{cell}</td>))}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!specs.specTable && specs.keySpecs.length === 0 && (
            <p className="text-sm text-muted-foreground">
              The model and technical specifications of this machine are being confirmed from supplier documentation. Ask
              us for the details, or request a quote and we will come back to you with confirmed information.
            </p>
          )}
        </div>
      </section>

      {/* Call-to-Action */}
      <section className="text-center py-12 px-4">
        <h2 className="text-2xl font-bold mb-4">
          Interested in this tractor?
        </h2>
        <div className="flex flex-wrap justify-center gap-4">
          <Button
            size="lg"
            className="btn-quote"
            onClick={() => (window.location.href = "/quote")}
          >
            Request a Quote
          </Button>
          <RegistryLink
            href={waHref(visible(phones.primary))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              size="lg"
              variant="outline"
              className="border-primary text-primary hover:bg-primary/10"
            >
              Chat on WhatsApp
            </Button>
          </RegistryLink>
        </div>
      </section>

      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default UsedTractors;
