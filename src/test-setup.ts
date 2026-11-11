// Non-standalone components get their template scope from AppModule. The unit-test build only
// compiles files reachable from the specs, so pull the module in to make component specs compile.
import './app/app.module';
