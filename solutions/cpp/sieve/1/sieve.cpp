#include "sieve.h"
#include <vector>

namespace sieve {
    std::vector<int> numbers_up_to(int number){
        std::vector<int> up_to = {};
        for (int i = 2; i <= number; i++){
            up_to.push_back(i);
        }
        return up_to;
    }
    std::vector<int> clean(std::vector<int> full){
        std::vector<int> clean_primes = {};
        for (int x : full){
            if(x != 0){
                clean_primes.push_back(x);
            }
        }
        return clean_primes;
    }
    std::vector<int> primes(int number){
        std::vector<int> up_to = numbers_up_to(number);
        for (size_t i=0; i<=up_to.size();i++){
            if(up_to[i] == 0){
                continue;
            }
            for (int j = (up_to[i]*2);j<=number; j += up_to[i]){
                up_to[j-2] = 0;
            }
        }
        return clean(up_to);
    }
}