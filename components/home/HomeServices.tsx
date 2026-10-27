import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Heart, Users, MapPin } from "lucide-react";
import { WEB_SERVICES } from "@/lib/web-services";
import styles from "@/components/companion/companion.module.css";
export default function HomeServices() {
  return (
    <section className={styles.section} aria-labelledby="home-services">
      <div className={styles.heading}>
        <div>
          <span className="ft-eyebrow">THE TEAM BEHIND YOUR GOOD TIMES</span>
          <h2 id="home-services">Your occasion. Our expertise.</h2>
          <p>
            Six services from Future Times Events. Bring your next event to
            life.
          </p>
        </div>
        <Link href="/equipment-hire">
          Explore all services <ArrowUpRight size={16} className="inline" />
        </Link>
      </div>
      <div className={styles.services}>
        {WEB_SERVICES.map((service) => (
          <Link
            href={`/equipment-hire/${service.slug}`}
            key={service.slug}
            className={styles.service}
          >
            <div className={styles.art}>
              <Image
                src={service.image}
                alt={service.name}
                fill
                sizes="(max-width:480px) 78vw,(max-width:768px) 45vw,30vw"
              />
            </div>
            <div>
              <h3>
                {service.name}
                <ArrowUpRight size={18} />
              </h3>
              <p>{service.description}</p>
            </div>
          </Link>
        ))}
      </div>
      <div className={styles.shortcuts}>
        <Link href="/community">
          <Heart size={16} />
          Your likes
        </Link>
        <Link href="/community?view=following">
          <Users size={16} />
          Following
        </Link>
        <Link href="/map">
          <MapPin size={16} />
          Find your way there
        </Link>
      </div>
    </section>
  );
}
