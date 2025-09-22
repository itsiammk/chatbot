"use client"

import Link from "next/link"
import { Check, Sparkles, Crown, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "/month",
    description: "Perfect for getting started",
    badge: null,
    features: [
      "1 chatbot",
      "100 messages/month", 
      "Basic knowledge base",
      "Email support",
      "Standard widget design"
    ],
    cta: "Get Started Free",
    ctaVariant: "outline" as const,
    popular: false
  },
  {
    name: "Pro",
    price: "$29",
    period: "/month",
    description: "For growing businesses",
    badge: "Most Popular",
    features: [
      "Unlimited chatbots",
      "5,000 messages/month",
      "Advanced knowledge base",
      "Custom branding",
      "Analytics dashboard",
      "Priority support",
      "API access",
      "Webhook integrations"
    ],
    cta: "Start Pro Trial",
    ctaVariant: "gradient" as const,
    popular: true
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "For large organizations",
    badge: "Contact Sales",
    features: [
      "Everything in Pro",
      "Unlimited messages",
      "White-label solution",
      "Custom integrations",
      "Dedicated support",
      "SLA guarantee",
      "Advanced analytics",
      "Multi-team management"
    ],
    cta: "Contact Sales",
    ctaVariant: "outline" as const,
    popular: false
  }
]

export function PricingSection() {
  return (
    <section className="py-20 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            <span className="text-foreground">Simple,</span>
            <span className="gradient-text"> transparent pricing</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Start free and scale as you grow. No hidden fees, no long-term contracts.
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan, index) => (
            <Card 
              key={index}
              className={`relative gradient-card border-border/50 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 ${
                plan.popular ? 'border-primary/50 shadow-lg neon-blue' : ''
              }`}
            >
              {/* Popular Badge */}
              {plan.badge && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <Badge className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-4 py-1">
                    {plan.popular ? <Crown className="w-3 h-3 mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                    {plan.badge}
                  </Badge>
                </div>
              )}

              <CardHeader className="text-center pb-4">
                <CardTitle className="text-2xl font-bold mb-2">{plan.name}</CardTitle>
                <div className="mb-2">
                  <span className="text-4xl font-bold gradient-text">{plan.price}</span>
                  {plan.period && <span className="text-muted-foreground">{plan.period}</span>}
                </div>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-6">
                {/* Features List */}
                <ul className="space-y-3">
                  {plan.features.map((feature, featureIndex) => (
                    <li key={featureIndex} className="flex items-center">
                      <div className="w-5 h-5 bg-green-500/10 rounded-full flex items-center justify-center mr-3 flex-shrink-0">
                        <Check className="w-3 h-3 text-green-500" />
                      </div>
                      <span className="text-sm text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>

                {/* CTA Button */}
                <Link href="/signup" className="block">
                  <Button 
                    className={`w-full h-11 ${
                      plan.ctaVariant === 'gradient' 
                        ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg neon-blue transition-all duration-200'
                        : ''
                    }`}
                    variant={plan.ctaVariant === 'gradient' ? 'default' : 'outline'}
                  >
                    {plan.ctaVariant === 'gradient' && <Zap className="mr-2 h-4 w-4" />}
                    {plan.cta}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* FAQ Section */}
        <div className="mt-20 max-w-3xl mx-auto">
          <h3 className="text-2xl font-bold text-center mb-8 gradient-text">
            Frequently Asked Questions
          </h3>
          
          <div className="space-y-6">
            <div className="glass rounded-lg p-6 border-white/20 backdrop-blur-xl">
              <h4 className="font-semibold mb-2">Can I change plans anytime?</h4>
              <p className="text-muted-foreground text-sm">
                Yes, you can upgrade or downgrade your plan at any time. Changes take effect immediately, 
                and we&apos;ll prorate any billing differences.
              </p>
            </div>
            
            <div className="glass rounded-lg p-6 border-white/20 backdrop-blur-xl">
              <h4 className="font-semibold mb-2">What happens if I exceed my message limit?</h4>
              <p className="text-muted-foreground text-sm">
                Your chatbot will continue to work, but you&apos;ll be charged $0.01 per additional message. 
                We&apos;ll notify you before you reach your limit.
              </p>
            </div>
            
            <div className="glass rounded-lg p-6 border-white/20 backdrop-blur-xl">
              <h4 className="font-semibold mb-2">Do you offer refunds?</h4>
              <p className="text-muted-foreground text-sm">
                We offer a 30-day money-back guarantee for all paid plans. If you&apos;re not satisfied, 
                we&apos;ll refund your payment in full.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}