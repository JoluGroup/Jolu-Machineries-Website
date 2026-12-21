import { useState } from "react";
import { Mail, Phone, MapPin, Clock, Send, MessageCircle, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import FieldError from "@/components/FieldError";
import { errorProps, useSubmission } from "@/hooks/use-submission";
import { missingSelections } from "@/lib/submit-feedback";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { productOptions, countyOptions } from "@/data/options";
import { emails, mailHref, officeTitle, phones, service, telHref, visible, visibleOffices, locations, waHref } from "@/config/business";
import DirectEnquiry from "@/components/DirectEnquiry";
import { FRONTEND_ONLY } from "@/lib/release-mode";

type Form = {
  name: string;
  email: string;
  phone: string;
  county: string;
  area: string;
  productInterest?: string | null;
  message: string;
};

const ContactSection = () => {
  const navigate = useNavigate();
  const { isSubmitting, fieldErrors, clearFieldError, submit } = useSubmission();
  const ID = "contact";
  const [formData, setFormData] = useState<Form>({
    name: "",
    email: "",
    phone: "",
    county: "",
    area: "",
    productInterest: "",
    message: "",
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData((s) => ({ ...s, [e.target.name]: e.target.value }));
    clearFieldError(e.target.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submit({
      precheck: () => missingSelections(formData, ["county"]),
      run: () => api.contact({ ...formData, productInterest: formData.productInterest || null }),
      success: { title: "Message sent!" },
      onStored: () => setFormData({ name: "", email: "", phone: "", county: "", area: "", productInterest: "", message: "" }),
    });
  };

  const contactInfo = [
    { icon: Mail, title: "Email", details: [visible(emails.general)].filter(Boolean) as string[], action: "Send Email" },
    { icon: Phone, title: "Phone", details: [visible(phones.primary)?.display, visible(phones.secondary)?.display].filter(Boolean) as string[], action: "Call Now" },
    { icon: MapPin, title: "Locations", details: visibleOffices().map((l) => officeTitle(l)), action: "Get Directions" },
    { icon: Clock, title: "Office Hours", details: (visible(locations.hours) ?? []).map((r) => r.display), action: "Schedule Visit" },
  ].filter((info) => info.details.length > 0);

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex-grow bg-white dark:bg-zinc-900 text-black dark:text-white">
        
        {/* ✅ Contact section now has an id */}
        <section id="contact" aria-label="Contact and locations" className="py-12 md:py-16">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-4xl md:text-5xl font-bold mb-4">Contact Jolu Machineries</h2>
              <p className="text-lg text-muted-foreground">
                Talk to our experts for personalized recommendations and quotes.
              </p>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">
              {/* Left: Info */}
              <div className="lg:col-span-1 space-y-6">
                {contactInfo.map((info, idx) => (
                  <Card key={idx} className="product-card">
                    <CardContent className="p-6">
                      <div className="flex items-center space-x-3 mb-2">
                        <info.icon size={18} />
                        <CardTitle className="text-xl">{info.title}</CardTitle>
                      </div>
                      <ul className="space-y-1 text-muted-foreground">
                        {info.details.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                      <div className="mt-4 flex gap-2">
                        {info.title === "Phone" && (
                          <Button
                            variant="secondary"
                            className="w-full justify-start"
                            onClick={() => { const href = telHref(visible(phones.primary)); if (href) window.open(href); }}
                          >
                            <Phone size={16} className="mr-2" /> Call Now
                          </Button>
                        )}
                        {info.title === "Email" && (
                          <Button
                            variant="secondary"
                            className="w-full justify-start"
                            onClick={() => { const href = mailHref(visible(emails.general)); if (href) window.open(href); }}
                          >
                            <Mail size={16} className="mr-2" /> Email Us
                          </Button>
                        )}
                      </div>
                      {waHref(visible(phones.primary)) && (
                        <div className="mt-2">
                          <Button
                            variant="secondary"
                            className="w-full justify-start"
                            onClick={() => { const href = waHref(visible(phones.primary)); if (href) window.open(href, "_blank"); }}
                          >
                            <MessageCircle size={16} className="mr-2" /> WhatsApp Chat
                          </Button>
                        </div>
                      )}
                      <div className="mt-2">
                        <Button
                          variant="secondary"
                          className="w-full justify-start"
                          onClick={() => navigate("/schedule")}
                        >
                          <Calendar size={16} className="mr-2" /> Schedule Demo
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {visible(service.support247) && (
                  <Card className="product-card">
                    <CardContent className="p-6">
                      <div className="flex items-center space-x-3 mb-2">
                        <MessageCircle size={18} />
                        <CardTitle className="text-xl">24/7 Customer Support</CardTitle>
                      </div>
                      <p className="text-muted-foreground">{visible(service.support247)}</p>
                      <p className="mt-2 text-xs text-muted-foreground">Customer support availability. Office and showroom hours are listed under Office Hours.</p>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Right: Form */}
              <div className="lg:col-span-2">
                <Card className="product-card">
                  <CardHeader>
                    <CardTitle>{FRONTEND_ONLY ? "Contact us" : "Send us a message"}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {FRONTEND_ONLY ? (
                      <DirectEnquiry purpose="make an enquiry" product={null} idPrefix="contact" heading="Reach us directly" headingLevel={3} variant="compact" />
                    ) : (
                    <form onSubmit={handleSubmit} className="space-y-6" aria-busy={isSubmitting}>
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor={`${ID}-name`} className="block mb-2 font-medium">Full Name *</label>
                          <Input
                            id={`${ID}-name`}
                            name="name"
                            value={formData.name}
                            onChange={handleInputChange}
                            required
                            placeholder="Enter your full name"
                            {...errorProps(fieldErrors, "name", ID)}
                          />
                          <FieldError errors={fieldErrors} name="name" idPrefix={ID} />
                        </div>
                        <div>
                          <label htmlFor={`${ID}-email`} className="block mb-2 font-medium">Email Address *</label>
                          <Input
                            id={`${ID}-email`}
                            name="email"
                            type="email"
                            value={formData.email}
                            onChange={handleInputChange}
                            required
                            placeholder="Enter your email"
                            {...errorProps(fieldErrors, "email", ID)}
                          />
                          <FieldError errors={fieldErrors} name="email" idPrefix={ID} />
                        </div>
                        <div>
                          <label htmlFor={`${ID}-phone`} className="block mb-2 font-medium">Phone Number *</label>
                          <Input
                            id={`${ID}-phone`}
                            name="phone"
                            value={formData.phone}
                            onChange={handleInputChange}
                            required
                            placeholder="+254 XXX XXX XXX"
                            {...errorProps(fieldErrors, "phone", ID)}
                          />
                          <FieldError errors={fieldErrors} name="phone" idPrefix={ID} />
                        </div>
                        <div>
                          <label htmlFor={`${ID}-county`} className="block mb-2 font-medium">County *</label>
                          <Select
                            value={formData.county}
                            onValueChange={(value) => { setFormData((s) => ({ ...s, county: value })); clearFieldError("county"); }}
                          >
                            <SelectTrigger id={`${ID}-county`} aria-label="County" aria-required="true" {...errorProps(fieldErrors, "county", ID)}>
                              <SelectValue placeholder="Select County" />
                            </SelectTrigger>
                            <SelectContent className="max-h-60 overflow-y-auto">
                              {countyOptions.map((county) => (
                                <SelectItem key={county} value={county}>
                                  {county}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FieldError errors={fieldErrors} name="county" idPrefix={ID} />
                        </div>
                        <div className="md:col-span-2">
                          <label htmlFor={`${ID}-area`} className="block mb-2 font-medium">Area/Town *</label>
                          <Input
                            id={`${ID}-area`}
                            name="area"
                            value={formData.area}
                            onChange={handleInputChange}
                            required
                            placeholder="e.g., Kilimani, Ruaka"
                            {...errorProps(fieldErrors, "area", ID)}
                          />
                          <FieldError errors={fieldErrors} name="area" idPrefix={ID} />
                        </div>
                        <div className="md:col-span-2">
                          <label htmlFor={`${ID}-productInterest`} className="block mb-2 font-medium">Product Interest</label>
                          <Select
                            value={formData.productInterest || ""}
                            onValueChange={(value) => setFormData((s) => ({ ...s, productInterest: value }))}
                          >
                            <SelectTrigger id={`${ID}-productInterest`} aria-label="Product Interest">
                              <SelectValue placeholder="Select product category" />
                            </SelectTrigger>
                            <SelectContent>
                              {productOptions.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <label htmlFor={`${ID}-message`} className="block mb-2 font-medium">Message *</label>
                        <Textarea
                          id={`${ID}-message`}
                          name="message"
                          value={formData.message}
                          onChange={handleInputChange}
                          required
                          minLength={10}
                          placeholder="Tell us what you need..."
                          {...errorProps(fieldErrors, "message", ID)}
                        />
                        <FieldError errors={fieldErrors} name="message" idPrefix={ID} />
                      </div>

                      <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? "Sending..." : (
                          <>
                            <Send className="mr-2 h-4 w-4" /> Send Message
                          </>
                        )}
                      </Button>
                    </form>
                    )}

                    {/* Offices: text addresses from the verified registry. Maps are withheld until each destination is verified
                        against the owner-approved location (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01). */}
                    {visibleOffices().length > 0 && (
                    <div className="mt-10 space-y-6">
                      <h3 className="text-xl font-semibold">Find Us</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {visibleOffices().map((l) => (
                        <div key={l.name} className="border border-slate-200 rounded-xl bg-card p-5 shadow-sm transition-shadow duration-300 hover:shadow-lg">
                          <div className="flex items-start gap-2">
                            <MapPin className="h-5 w-5 shrink-0 text-primary mt-0.5" />
                            <div>
                              <h4 className="font-medium">{officeTitle(l)}</h4>
                              <p className="text-sm text-muted-foreground">{l.address}</p>
                            </div>
                          </div>
                        </div>
                        ))}
                      </div>
                    </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ContactSection;
