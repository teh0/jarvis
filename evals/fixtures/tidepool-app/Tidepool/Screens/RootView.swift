import SwiftUI

struct RootView: View {
    var body: some View {
        TabView {
            Tab("Accueil", systemImage: "house") {
                HomeView()
            }
        }
        .tint(Theme.tint)
    }
}

struct HomeView: View {
    var body: some View {
        NavigationStack {
            Text("Tidepool")
                .foregroundStyle(Theme.text)
                .navigationTitle("Tidepool")
        }
    }
}

#Preview {
    RootView()
}
