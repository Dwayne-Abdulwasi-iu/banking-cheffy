import Link from "next/link";
import {
  ShieldCheck,
  CreditCard,
  ArrowRightLeft,
  TrendingUp,
  Bell,
  Smartphone,
  ChevronRight,
  Star,
  Building2,
  Lock,
  Globe,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <nav className="bg-white border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <Building2 className="h-8 w-8 text-blue-700" />
              <span className="text-xl font-bold text-blue-700">CHAFFEY BANK</span>
            </div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-gray-600 hover:text-blue-700 text-sm font-medium">Features</a>
              <a href="#security" className="text-gray-600 hover:text-blue-700 text-sm font-medium">Security</a>
              <a href="#testimonials" className="text-gray-600 hover:text-blue-700 text-sm font-medium">Reviews</a>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/login" className="text-sm font-medium text-blue-700 hover:underline">Log in</Link>
              <Link
                href="/register"
                className="bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-blue-800 transition-colors"
              >
                Open Account
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-900 text-white py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-blue-600/40 text-blue-100 text-sm font-medium px-4 py-2 rounded-full mb-6 border border-blue-500/30">
            <ShieldCheck className="h-4 w-4" />
            Bank-grade security · FDIC Insured up to $250,000
          </div>
          <h1 className="text-5xl md:text-6xl font-bold mb-6 leading-tight">
            Banking that works
            <span className="text-blue-300"> for you</span>
          </h1>
          <p className="text-xl text-blue-100 mb-10 max-w-2xl mx-auto">
            Open a free account in minutes. Enjoy instant transfers, smart savings, virtual cards, and powerful financial tools — all in one place.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/register"
              className="bg-white text-blue-700 font-semibold px-8 py-4 rounded-xl hover:bg-blue-50 transition-colors flex items-center justify-center gap-2"
            >
              Get started — it&apos;s free
              <ChevronRight className="h-5 w-5" />
            </Link>
            <Link
              href="/login"
              className="border border-blue-300 text-white font-semibold px-8 py-4 rounded-xl hover:bg-blue-700/50 transition-colors"
            >
              Sign in to your account
            </Link>
          </div>
          <p className="mt-6 text-blue-200 text-sm">No credit card required · Takes less than 3 minutes</p>
        </div>
        <div className="max-w-4xl mx-auto mt-20 grid grid-cols-2 md:grid-cols-4 gap-6">
          {[
            { value: "$2.4B+", label: "Assets managed" },
            { value: "500K+", label: "Happy customers" },
            { value: "99.99%", label: "Uptime guarantee" },
            { value: "0 fees", label: "On basic accounts" },
          ].map((item) => (
            <div key={item.label} className="text-center bg-blue-600/30 rounded-xl p-4 border border-blue-500/20">
              <p className="text-3xl font-bold text-white">{item.value}</p>
              <p className="text-blue-200 text-sm mt-1">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 px-4 bg-gray-50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Everything you need to manage your money</h2>
            <p className="text-xl text-gray-600">Powerful features built for modern banking needs</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              { icon: <ArrowRightLeft className="h-6 w-6 text-blue-700" />, title: "Instant Transfers", desc: "Send money between accounts instantly. External transfers typically arrive within 1-2 business days." },
              { icon: <CreditCard className="h-6 w-6 text-blue-700" />, title: "Virtual & Physical Cards", desc: "Create virtual cards for online shopping. Freeze, unfreeze, and set spending limits anytime." },
              { icon: <TrendingUp className="h-6 w-6 text-blue-700" />, title: "Spending Analytics", desc: "Understand your spending habits with beautiful charts and category breakdowns." },
              { icon: <Bell className="h-6 w-6 text-blue-700" />, title: "Real-time Alerts", desc: "Get instant notifications for every transaction. Stay on top of your finances." },
              { icon: <ShieldCheck className="h-6 w-6 text-blue-700" />, title: "Advanced Security", desc: "Two-factor authentication, biometric login, and automatic fraud detection." },
              { icon: <Smartphone className="h-6 w-6 text-blue-700" />, title: "Bill Payments", desc: "Pay all your bills in one place. Set up recurring payments so you never miss a due date." },
            ].map((feature) => (
              <div key={feature.title} className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mb-4">{feature.icon}</div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-gray-600">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Account Types */}
      <section className="py-24 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Choose the right account for you</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { name: "Checking", rate: "0 fees", desc: "For everyday spending and bill payments. No monthly fees." },
              { name: "Savings", rate: "4.50% APY", desc: "High-yield savings to grow your money faster." },
              { name: "Credit", rate: "19.99% APR", desc: "Build your credit with our flexible credit account." },
              { name: "Investment", rate: "Market rates", desc: "Grow your wealth with investment accounts." },
            ].map((acct) => (
              <div key={acct.name} className="border border-gray-200 rounded-2xl p-6 hover:border-blue-300 transition-colors">
                <h3 className="text-xl font-bold text-gray-900 mb-2">{acct.name}</h3>
                <p className="text-2xl font-bold text-blue-700 mb-3">{acct.rate}</p>
                <p className="text-gray-600 text-sm mb-4">{acct.desc}</p>
                <Link href="/register" className="text-blue-700 text-sm font-medium hover:underline flex items-center gap-1">
                  Open account <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="py-24 px-4 bg-gray-900 text-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl font-bold mb-6">Your security is our top priority</h2>
              <p className="text-gray-400 text-lg mb-8">We use the same security standards as the world&apos;s leading financial institutions.</p>
              <div className="space-y-4">
                {[
                  { icon: <Lock className="h-5 w-5" />, title: "256-bit AES Encryption", desc: "All data is encrypted in transit and at rest" },
                  { icon: <ShieldCheck className="h-5 w-5" />, title: "Two-Factor Authentication", desc: "Add an extra layer of security with TOTP 2FA" },
                  { icon: <Globe className="h-5 w-5" />, title: "FDIC Insured", desc: "Deposits insured up to $250,000 per depositor" },
                  { icon: <Bell className="h-5 w-5" />, title: "Fraud Monitoring", desc: "24/7 automated fraud detection and alerts" },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-blue-700 rounded-lg flex items-center justify-center flex-shrink-0">{item.icon}</div>
                    <div>
                      <h4 className="font-semibold text-white">{item.title}</h4>
                      <p className="text-gray-400 text-sm">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Security Score", value: "A+" },
                { label: "Uptime", value: "99.99%" },
                { label: "Data Centers", value: "SOC 2" },
                { label: "Compliance", value: "PCI DSS" },
              ].map((s) => (
                <div key={s.label} className="bg-gray-800 rounded-2xl p-6 text-center border border-gray-700">
                  <p className="text-4xl font-bold text-blue-400">{s.value}</p>
                  <p className="text-gray-400 mt-2">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonials" className="py-24 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Trusted by hundreds of thousands</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { name: "James K.", role: "Software Engineer", text: "The virtual card feature is incredible. I create a new one for each subscription and my actual account details are never exposed." },
              { name: "Maria L.", role: "Freelancer", text: "Finally a bank that actually works for freelancers. The savings account rate is amazing and the app is beautiful." },
            ].map((review) => (
              <div key={review.name} className="bg-gray-50 rounded-2xl p-8 border border-gray-100">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, i) => <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />)}
                </div>
                <p className="text-gray-700 mb-6 italic">&ldquo;{review.text}&rdquo;</p>
                <div>
                  <p className="font-bold text-gray-900">{review.name}</p>
                  <p className="text-gray-500 text-sm">{review.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-blue-700 py-20 px-4 text-white text-center">
        <h2 className="text-4xl font-bold mb-4">Ready to take control of your finances?</h2>
          <p className="text-blue-100 text-xl mb-8">Join 500,000+ customers who trust CHAFFEY BANK</p>
        <Link href="/register" className="bg-white text-blue-700 font-bold px-10 py-4 rounded-xl hover:bg-blue-50 transition-colors inline-flex items-center gap-2 text-lg">
          Open your free account <ChevronRight className="h-5 w-5" />
        </Link>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-12 px-4">
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Building2 className="h-6 w-6 text-blue-400" />
              <span className="text-white font-bold">CHAFFEY BANK</span>
            </div>
            <p className="text-sm">FDIC insured. Member FDIC. Equal Housing Lender.</p>
          </div>
          {[
            { title: "Products", links: ["Checking", "Savings", "Credit Cards", "Loans"] },
            { title: "Company", links: ["About", "Careers", "Press", "Blog"] },
            { title: "Support", links: [{ label: "Help Center", href: "#" }, { label: "Contact Us", href: "/support/contact" }, { label: "Security", href: "#" }, { label: "Privacy", href: "#" }] },
          ].map((col) => (
            <div key={col.title}>
              <p className="text-white font-semibold mb-4">{col.title}</p>
              <ul className="space-y-2">
                {col.links.map((link) => {
                  const href = typeof link === 'string' ? '#' : link.href;
                  const label = typeof link === 'string' ? link : link.label;
                  return <li key={label}><a href={href} className="hover:text-white text-sm">{label}</a></li>;
                })}
              </ul>
            </div>
          ))}
        </div>
        <div className="max-w-7xl mx-auto mt-12 pt-8 border-t border-gray-800 text-center text-sm">
          © {new Date().getFullYear()} CHAFFEY BANK. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
