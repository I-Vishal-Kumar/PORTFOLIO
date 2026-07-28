import Hero from "@/components/sections/Hero";
import Projects from "@/components/sections/Projects";
import Experience from "@/components/sections/Experience";
import Greenhouse from "@/components/sections/Greenhouse";
import Garden from "@/components/sections/Garden";
import Contact from "@/components/sections/Contact";
import Footer from "@/components/sections/Footer";

export default function Home() {
  return (
    <main>
      <Hero />
      <Projects />
      <Experience />
      <Greenhouse />
      <Garden />
      <Contact />
      <Footer />
    </main>
  );
}
