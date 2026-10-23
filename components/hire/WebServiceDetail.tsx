"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, Mail, RefreshCw } from "lucide-react";
import { listServices, formatMoney, type HireService } from "@/lib/services";
import {
  findWebService,
  webServiceForPackage,
  serviceEnquiryHref,
} from "@/lib/web-services";
import styles from "./services.module.css";
export default function WebServiceDetail({ slug }: { slug: string }) {
  const service = findWebService(slug)!;
  const [packages, setPackages] = useState<HireService[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    listServices()
      .then((data) => {
        if (active)
          setPackages(
            data.filter((item) => webServiceForPackage(item)?.slug === slug),
          );
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, attempt]);
  return (
    <div className={`container ft-page collection-page ${styles.page}`}>
      <Link className="ft-text-link" href="/equipment-hire">
        <ArrowLeft size={16} />
        All our services
      </Link>
      <header className="collection-heading">
        <span className="ft-eyebrow">FUTURE TIMES EVENTS</span>
        <h1>{service.name}</h1>
        <p>{service.description}</p>
      </header>
      <div className={styles.detailGrid}>
        <div className={styles.detailArt}>
          <Image
            src={service.image}
            alt={service.name}
            fill
            sizes="(max-width:768px) 90vw, 55vw"
            priority
          />
        </div>
        <section className={styles.enquiry}>
          <span className="ft-eyebrow">MADE FOR YOUR OCCASION</span>
          <h2>Let’s plan your setup.</h2>
          <p>{service.detail}</p>
          <p>
            Share your event date, venue and requirements. Our team will confirm
            the options, price and availability for your event.
          </p>
          <a
            className="ft-button ft-button-primary"
            href={serviceEnquiryHref(service)}
          >
            <Mail size={16} />
            Enquire with our team
          </a>
          <small>
            Opens an email to the Future Times Events support address.
          </small>
        </section>
      </div>
      <section className={styles.packages}>
        <div className={styles.packageHeading}>
          <h2>Explore your options.</h2>
          <p>
            Choose a published package to check dates and make a booking
            request.
          </p>
        </div>
        {loading ? (
          <p role="status">Loading available packages…</p>
        ) : error ? (
          <div role="alert">
            <p>
              We couldn’t load the published packages. You can still enquire
              with our team.
            </p>
            <button
              className="ft-button ft-button-outline"
              onClick={() => {
                setLoading(true);
                setError(false);
                setAttempt((value) => value + 1);
              }}
            >
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        ) : packages.length ? (
          <div className={styles.packageGrid}>
            {packages.map((item) => (
              <Link
                href={`/equipment-hire/${item.id}`}
                className={styles.package}
                key={item.id}
              >
                <div>
                  <h3>{item.name}</h3>
                  <p>
                    {formatMoney(item.base_price, item.currency)} / {item.unit}
                  </p>
                  <small>
                    {item.deposit_percent}% deposit · Availability checked for
                    your dates
                  </small>
                </div>
                <ArrowUpRight size={18} />
              </Link>
            ))}
          </div>
        ) : (
          <p className={styles.quoteNote}>
            This service is arranged with our team. Send an enquiry to discuss
            your event and get a quote.
          </p>
        )}
      </section>
    </div>
  );
}
