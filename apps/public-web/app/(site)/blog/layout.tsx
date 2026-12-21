import type { ReactNode } from "react";

export default function BlogLayout({ children }: { children: ReactNode }) {
    return (
        <section className="w-full ">
            <link
                rel="stylesheet"
                href="https://fonts.googleapis.com/css2?family=Gilda+Display&display=swap"
            />
            {children}
        </section>
    );
}
